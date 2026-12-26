
"""Private desktop state and Git snapshots for the shared Node image engine."""
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib
import io
import json
import os
import re
import subprocess
import threading
from cms_core.storage import save_json, write_bytes
import zipfile
import urllib.request
import urllib.error

MANAGER = Path(__file__).resolve().parents[1]
SITE = MANAGER.parent / 'XHBlogs'
PRIVATE = MANAGER / 'manager_data' / 'picbed'
SEED = SITE / 'data/picbed.json'
BLOG = os.getenv('BLOG_PUBLIC_URL','').rstrip('/')
TOKEN = PRIVATE / 'imgli-token.txt'
LOCK = threading.Lock()
PROVIDERS = ('imgli', 'vercel', 'lsky')
ASSETS = re.compile(r'public/(?:uploads/(?:editor|mirrors)/[a-f0-9]{64}\.(?:jpg|png|webp|gif|avif)|images/daily-briefing/(?:console-)?[a-f0-9-]+\.(?:jpg|jpeg|png|webp))$')
SOURCES = re.compile(r'(?:siteConfig\.ts|data/(?:albums\.ts|friends\.ts|projects\.ts|dailyBriefingCovers\.json|picbed\.json)|app/about/about\.md|(?:posts|chatters|(?:posts/)?moments)/[^/]+\.md|public/.*\.(?:png|jpe?g|webp|gif|avif))$', re.I)


def now():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')


def read(file, fallback=None):
    return json.loads(file.read_text(encoding='utf-8')) if file.exists() else fallback


def put(file, value):
    if isinstance(value, bytes):
        write_bytes(file, value)
    else:
        save_json(file, value)


def environment():
    env = os.environ.copy()
    if TOKEN.is_file():
        env['IMGLI_TOKEN'] = TOKEN.read_text(encoding='utf-8-sig').strip()
    config = read(PRIVATE / 'lsky.json', {})
    if config:
        env.update(LSKY_URL=config['url'], LSKY_TOKEN=config['token'])
    return env


def engine(action, *, event=None, cancel=None, **args):
    payload = json.dumps(dict(action=action, cache=str(PRIVATE), **args)).encode()
    with subprocess.Popen(['node', str(SITE / 'scripts/image-sync.mjs')], cwd=SITE,
                          env=environment(), stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0)) as proc:
        proc.stdin.write(payload)
        proc.stdin.close()
        data = None
        try:
            for line in proc.stdout:
                if cancel and cancel.is_set():
                    raise InterruptedError('任务已取消，已完成的副本会保留')
                record = json.loads(line)
                if record['type'] == 'done':
                    data = record['data']
                elif event:
                    event(record)
            if proc.wait() or data is None:
                error = proc.stderr.read().decode('utf-8', errors='replace').strip()
                raise ValueError(error[:200] if len(error) <= 200 else '图片引擎运行失败，请检查 Node.js 与依赖')
            return data
        finally:
            if proc.poll() is None:
                proc.terminate()


def public_read(path, limit=4_000_000):
    if not BLOG.startswith('https://'):
        raise ValueError('请设置 BLOG_PUBLIC_URL 为站点 HTTPS 地址')
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *args):
            return None

    with urllib.request.build_opener(NoRedirect).open(BLOG + path, timeout=15) as response:
        if response.geturl() != BLOG + path:
            raise ValueError('线上地址发生重定向')
        data = response.read(limit + 1)
        if len(data) > limit:
            raise ValueError('线上响应过大')
        return data


def production():
    if not BLOG:
        return git('rev-parse','HEAD').decode().strip()
    try:
        version = json.loads(public_read('/api/mobile/index'))['version']
        if re.fullmatch('[a-f0-9]{40}', version):
            return version
    except urllib.error.HTTPError as exc:
        reason = '发生重定向，请检查主域名' if 300 <= exc.code < 400 else f'HTTP {exc.code}'
        raise ValueError(f'{BLOG} 版本接口{reason}') from None
    except OSError as exc:
        raise ValueError(f'{BLOG} 连接失败，请检查网络或证书（{type(exc).__name__}）') from None
    except (ValueError, KeyError, TypeError):
        pass
    raise ValueError('线上索引未返回有效的 40 位提交版本，请检查生产部署')


def git(*args):
    env = dict(os.environ, GIT_TERMINAL_PROMPT='0')
    return subprocess.run(['git','-C',str(SITE.parent),*args], check=True, capture_output=True,
                          timeout=90, env=env).stdout


@contextmanager
def snapshot(version, changes=None):
    if not re.fullmatch('[a-f0-9]{40}', version):
        raise ValueError('无效的线上版本')
    with TemporaryDirectory(dir=PRIVATE) as temp:
        root = Path(temp)
        archive = git('archive','--format=zip',version+':XHBlogs')
        with zipfile.ZipFile(io.BytesIO(archive)) as files:
            for f in files.infolist():
                if SOURCES.fullmatch(f.filename) and root.resolve() in (root/f.filename).resolve().parents:
                    put(root/f.filename, files.read(f))
        for name, value in (changes or {}).items():
            if SOURCES.fullmatch(name) and root.resolve() in (root/name).resolve().parents:
                if value is None:
                    (root/name).unlink(missing_ok=True)
                else:
                    put(root/name, value)
        yield root


def prior_manifest():
    try:
        return json.loads(public_read('/image-mirrors.json'))
    except (OSError, ValueError):
        pass
    return None


def assets(root, manifest, *, optional=False):
    for src, item in manifest['items'].items():
        url = item['urls'].get('vercel')
        if url and url.startswith('/uploads/mirrors/') and ASSETS.fullmatch('public' + url):
            file = root / ('public' + url)
            if optional and not file.is_file():
                continue
            data = file.read_bytes()
            if hashlib.sha256(data).hexdigest() != item['hash']:
                if optional:
                    continue
                raise ValueError('待部署副本已更改，请重新同步')
            yield 'public' + url, data


def migrate(provider, order=None, *, event=None, cancel=None, version=None):
    PRIVATE.mkdir(parents=True, exist_ok=True)
    version = version or production()
    seed = read(SEED)
    target = order if order is not None else seed['order']
    with snapshot(version) as root:
        for name, data in assets(SITE, seed, optional=True):
            put(root/name, data)
        prior = read(root / 'data/picbed.json')
        if prior and prior.get('order'):
            prior = prior_manifest() or prior
        result = engine('sync', root=str(root), seed=seed, prior=prior, provider=provider,
                        order=target, online=True, event=event, cancel=cancel)
        report = dict(provider=provider, version=version, time=now(),
                      success=result['success'], results=result['results'])
        put(PRIVATE / (provider + '-report.json'), report)
        if cancel and cancel.is_set():
            raise InterruptedError('同步已取消')
        if result['success']:
            if provider == 'vercel':
                for name, data in assets(root, dict(items=result['items'])):
                    put(SITE/name, data)
            if target:
                put(SEED, result['manifest'])
        return report


def prepare_publish(head, publish_files, content_only):
    """Check precisely the candidate Git tree, before changing local files or pushing."""
    PRIVATE.mkdir(parents=True, exist_ok=True)
    if not LOCK.acquire(blocking=False):
        raise ValueError('正在进行图床同步，请稍后发布')
    try:
        with snapshot(head, publish_files) as root:
            seed = read(SEED)
            current = read(root / 'data/picbed.json', {})
            if not seed['order']:
                raise ValueError('请先在图库配置管理中完成首选图床同步')
            if content_only and current.get('order') != seed['order']:
                raise ValueError('图床设置尚未上线，请先仅同步源码')
            refs = engine('scan', root=str(root))['refs']
            for ref in refs:
                name = 'public' + ref['src']
                if not ASSETS.fullmatch(name) or (root/name).is_file():
                    continue
                file = (MANAGER if name.startswith('public/uploads/editor/') else SITE) / name
                if file.is_file():
                    data = file.read_bytes()
                    if '/editor/' in name and hashlib.sha256(data).hexdigest() != file.stem:
                        raise ValueError('编辑器原图摘要不匹配')
                    put(root/name, data)
                    if seed['order'][0] == 'vercel' or '/editor/' not in name:
                        publish_files[name] = data
            for name, data in assets(SITE, seed, optional=True):
                put(root/name, data)
            result = engine('publish', root=str(root), seed=seed, prior=prior_manifest() or current,
                            provider=seed['order'][0], order=seed['order'])
            if not result['success']:
                failed = [r for r in result['results'] if r['status'] == 'failed']
                put(PRIVATE/'publish-report.json', result['results'])
                raise ValueError(f"首选图床缺少 {len(failed)} 张图片 · {failed[0]['pages'][0]} · {failed[0]['error']}")
            for name, data in assets(root, result['manifest']):
                publish_files[name] = data
            pending = result['pendingBackups']
            put(PRIVATE/'publish-report.json', result['results'] + pending)
            uploaded = sum(row['status']=='uploaded' for row in result['results'])
            summary = f"图片 {len(refs)} 项，新上传 {uploaded}，复用或验证 {len(refs)-uploaded}"
            if pending:
                summary += f" · ⚠ {len(pending)} 项待补备份，下次发布重试"
            publish_files['data/picbed.json'] = (json.dumps(result['manifest'], ensure_ascii=False, indent=2) + '\n').encode()
            return summary
    finally:
        LOCK.release()
