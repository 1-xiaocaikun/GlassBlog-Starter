
"""Desktop-only image provider controls. No upstream credentials cross the API."""
import re
from pathlib import Path
from tempfile import TemporaryDirectory
import threading
import uuid

from fastapi import APIRouter, Body, Depends, File, Form, HTTPException, Request, UploadFile

from cms_core import image_manager as m


def local_only(request: Request):
    origin = request.headers.get('origin')
    if origin and not re.fullmatch(r'http://(?:127\.0\.0\.1|localhost):\d+', origin):
        raise HTTPException(403, '仅限本机控制台')
    if request.method != 'GET' and request.headers.get('x-blog-manager') != 'picbed':
        raise HTTPException(403, '缺少本机操作标识')


router = APIRouter(dependencies=[Depends(local_only)])
jobs = {}
stops = {}


def configured():
    env = m.environment()
    return dict(imgli=bool(env.get('IMGLI_TOKEN')), vercel=True,
                lsky=bool(env.get('LSKY_TOKEN') and env.get('LSKY_URL')))


def provider_id(value):
    if value not in m.PROVIDERS or not configured()[value]:
        raise HTTPException(422, '未知或未配置的图床')
    return value


def latest_job():
    return next((j for j in reversed(list(jobs.values())) if j['state'] == 'running'), None)


@router.get('/providers')
def providers():
    settings = m.read(m.SEED)
    status = configured()
    reports = {p: m.read(m.PRIVATE / (p + '-report.json')) for p in m.PROVIDERS}
    return dict(success=True, order=settings['order'], configured=status, reports=reports,
                tests=m.read(m.PRIVATE/'tests.json', {}), active=latest_job(),
                published=m.read(m.PRIVATE/'scan.json'), lastPublish=m.read(m.PRIVATE/'publish-report.json', []), publishFailures=[
                    r for r in m.read(m.PRIVATE/'publish-report.json', []) if r['status'] == 'failed'])


def start(provider, order=None):
    if not m.LOCK.acquire(blocking=False):
        raise HTTPException(409, '另一项同步正在进行')
    key = uuid.uuid4().hex
    stop = stops[key] = threading.Event()
    job = jobs[key] = dict(id=key, provider=provider, order=order, state='running',
                           message='正在核对线上版本', total=0, results=[])

    def event(record):
        if record['type'] == 'scan':
            job.update(total=len(record['refs']), message='正在检查并补齐图片')
        else:
            job['results'].append(record['result'])

    def worker():
        try:
            report = m.migrate(provider, order, event=event, cancel=stop)
            if not report['success']:
                job.update(state='failed', message='部分图片未通过验证，原排序保持不变')
            else:
                job.update(state='done', message='站内副本已准备，等待部署' if provider == 'vercel'
                           else '全部通过验证，设置随下次源码发布生效')
        except InterruptedError as e:
            job.update(state='cancelled', message=str(e))
        except Exception as e:
            job.update(state='failed', message=str(e) if isinstance(e, ValueError) else '同步失败，请检查网络或本地文件')
        finally:
            stops.pop(key, None)
            while len(jobs) > 20:
                jobs.pop(next(iter(jobs)))
            m.LOCK.release()

    threading.Thread(target=worker, daemon=True).start()
    return {'success':True, 'job':job}


@router.put('/providers')
def reorder(payload: dict = Body(...)):
    order = payload.get('order')
    if not isinstance(order, list) or not order or not all(isinstance(i,str) for i in order) or len(set(order)) != len(order):
        raise HTTPException(422,'图床排序无效')
    for name in order:
        provider_id(name)
    return start(order[0], order)


@router.post('/sync')
def sync(payload: dict = Body(...)):
    return start(provider_id(payload.get('provider')))


@router.get('/jobs/{job_id}')
def job_info(job_id: str):
    if job_id not in jobs:
        raise HTTPException(404,'任务已过期，请刷新并重新同步')
    return {'success':True, 'job':jobs[job_id]}


@router.post('/jobs/{job_id}/cancel')
def cancel(job_id: str):
    if job_id in stops:
        stops[job_id].set()
    return dict(success=True, message='当前图片检查完成后停止')


@router.post('/jobs/{job_id}/retry')
def retry(job_id: str):
    job = job_info(job_id)['job']
    return start(provider_id(job['provider']), job['order'])


@router.post('/scan')
def scan():
    try:
        version = m.production()
        m.PRIVATE.mkdir(parents=True, exist_ok=True)
        with m.snapshot(version) as root:
            refs = m.engine('scan', root=str(root))['refs']
            online = m.prior_manifest() if (root/'data/picbed.json').is_file() else None
            if m.production() != version or (online and online.get('version', version) != version):
                raise ValueError('扫描期间线上版本发生变化，请重新扫描')
            available = (online or {}).get('items')
            known = isinstance(available, dict)
            if not known:
                available = {}
            for ref in refs:
                ref['providers'] = list(available.get(ref['src'],{}).get('urls',{}))
            report = dict(time=m.now(), version=version, refs=refs, known=known, order=(online or {}).get('order',[]))
            m.put(m.PRIVATE/'scan.json',report)
            return dict(success=True, **report)
    except ValueError as e:
        raise HTTPException(422, str(e)) from None


@router.post('/test')
def test_connection(payload: dict = Body(...)):
    provider = provider_id(payload.get('provider'))
    try:
        if provider == 'vercel':
            with TemporaryDirectory(dir=m.SITE/'public'):
                if m.BLOG and b'<svg' not in m.public_read('/images/briefing-default.svg')[:1024]:
                    raise ValueError('线上静态资源校验失败')
            result = dict(success=True, message='本地目录可写，线上静态图可访问' if m.BLOG else '本地目录可写，未设置 BLOG_PUBLIC_URL，跳过线上测试')
        else:
            result = m.engine('test', provider=provider)
    except (ValueError, OSError) as e:
        result = dict(success=False, message=str(e) if isinstance(e,ValueError) else '图床连接失败')
    result['time'] = m.now()
    m.put(m.PRIVATE/'tests.json', {**m.read(m.PRIVATE/'tests.json',{}), provider:result})
    return result


def stage(file):
    data = file.file.read(20 * 1024 * 1024 + 1)
    if len(data) > 20 * 1024 * 1024:
        raise HTTPException(413,'图片超过 20 MiB')
    m.PRIVATE.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=m.PRIVATE) as temp:
        tmp = Path(temp)/'image'
        m.put(tmp,data)
        try:
            info = m.engine('inspect', file=str(tmp))
        except ValueError as e:
            raise HTTPException(422,str(e)) from None
    m.put(m.PRIVATE/'originals'/info['hash'],data)
    return info, data


@router.post('/repair')
def repair(src: str = Form(...), file: UploadFile = File(...)):
    reports = [m.read(m.PRIVATE / (p+'-report.json'), {}).get('results',[]) for p in m.PROVIDERS]
    reports.append(m.read(m.PRIVATE/'publish-report.json',[]))
    if not any(r['src']==src and r['status']=='failed' for rows in reports for r in rows):
        raise HTTPException(422,'仅可为缺失的图片补图')
    with m.LOCK:
        info, _ = stage(file)
        key = m.PRIVATE/'repair.json'
        m.put(key,{**m.read(key,{}), src:info['hash']})
    return dict(success=True, message='原图已在本机补齐，请重试同步')


@router.post('/upload')
def upload(file: UploadFile = File(...), publish: bool = Form(False)):
    info, data = stage(file)
    url = '/uploads/editor/' + info['hash'] + '.' + info['ext']
    m.put(m.MANAGER / 'public' / url.lstrip('/'),data)
    if publish:
        order = m.read(m.SEED)['order']
        if not order:
            raise HTTPException(409, '请先设置首选图床')
        if order[0] != 'vercel':
            try:
                with m.LOCK:
                    result = m.engine('upload', provider=provider_id(order[0]), file=str(m.PRIVATE/'originals'/info['hash']))
                url = result['url']
            except ValueError as e:
                raise HTTPException(422,str(e)) from None
    return dict(success=True, url=url)
