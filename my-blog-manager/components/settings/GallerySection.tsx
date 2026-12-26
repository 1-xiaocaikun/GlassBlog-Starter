
"use client"

import { useEffect, useState } from 'react'
import { ArrowUp, ArrowDown, Check, Cloud, RotateCw, ShieldCheck } from 'lucide-react'
import { picbed } from '../picbedClient'

const hosts = {
  imgli: ['Imgli', 'img.li · 公开直链'],
  vercel: ['Vercel', '站内静态文件 · 发布后生效'],
  lsky: ['Lsky Pro', '兼容 Lsky Pro API 的图床']
} as const
type Host = keyof typeof hosts
type Row = { src: string, pages: string[], status: string, error?: string }
type Job = { id:string, provider:Host, state:string, message:string, total:number, results:Row[] }
type Info = {
  order:Host[], configured:Record<Host,boolean>, active:Job | null,
  tests:Partial<Record<Host,{time:string,message:string,success:boolean}>>,
  reports:Record<Host,{time:string,version:string,results:Row[]} | null>,
  lastPublish:Row[], published:{known?:boolean,order?:Host[],version:string,refs:{src:string,providers:Host[]}[]} | null, publishFailures:Row[]
}
const names:Record<string,string> = {pending:'待补备份',failed:'失败',uploaded:'已上传',reused:'已复用',verified:'已验证',staged:'等待部署'}
const button = 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold transition enabled:hover:border-teal-500 enabled:hover:text-teal-600 disabled:opacity-40 dark:bg-slate-800 dark:border-slate-600'
const primary = 'rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-40'
const stamp = (date?:string) => date ? new Date(date).toLocaleString('zh-CN', {hour12:false}) : '暂无记录'

export default function GallerySection() {
  const [info,setInfo] = useState<Info>()
  const [order,setOrder] = useState<Host[]>([])
  const [job,setJob] = useState<Job | null>(null)
  const [busy,setBusy] = useState('')
  const [notice,setNotice] = useState('')
  const running = job?.state === 'running'
  const locked = !!busy || running
  const changed = JSON.stringify(order) !== JSON.stringify(info?.order)
  const failure = (error:unknown) => setNotice(error instanceof Error ? error.message : '请检查本地控制台连接')

  async function refresh(reset=false) {
    const next = await picbed<Info>('providers')
    setInfo(next)
    if (reset) setOrder(next.order.length ? next.order : ['imgli','vercel'])
    if (next.active) setJob(next.active)
  }
  useEffect(() => { refresh(true).catch(failure) }, [])
  useEffect(() => {
    if (!job || job.state !== 'running') return
    const timer = window.setTimeout(async () => {
      try {
        const result = await picbed<{job:Job}>('jobs/' + job.id)
        setJob(result.job)
        if (result.job.state !== 'running') await refresh(result.job.state === 'done')
      } catch (error) { failure(error); setJob(null) }
    }, 1200)
    return () => window.clearTimeout(timer)
  }, [job])

  async function action(route:string, body?:object, method='POST') {
    setBusy(route)
    setNotice('')
    try {
      const result = await picbed<{message?:string,job?:Job,refs?:unknown[]}>(route,method,body)
      if (result.job) setJob(result.job)
      else setNotice(result.refs ? '线上已扫描 ' + result.refs.length + ' 个图片地址' : result.message || '已完成')
    } catch (error) { failure(error) }
    finally {
      try { await refresh() } catch (error) { failure(error) }
      setBusy('')
    }
  }
  function move(id:Host, to:number) {
    const next = order.filter(x=>x!==id)
    next.splice(to,0,id)
    setOrder(next)
  }
  function details(rows:Row[], title:string) {
    if (!rows.length) return null
    return <details className="mt-3 text-xs">
      <summary className="cursor-pointer font-bold text-teal-700 dark:text-teal-300">{title} · {rows.length}</summary>
      <div className="max-h-72 overflow-auto divide-y divide-slate-200 dark:divide-slate-700">
        {rows.map(row=><div key={row.src} className="py-3 space-y-1">
          <div className="font-semibold">{row.pages.join(' / ')} · {names[row.status]}</div>
          <p className="break-all text-slate-500 dark:text-slate-400">{row.src}</p>
          {row.error && <div className="flex flex-wrap items-center gap-2 text-rose-600 dark:text-rose-300">
            {row.error}
            <label className={button}>选择本地原图补齐<input type="file" accept="image/*" className="hidden" disabled={locked}
              onChange={e=>{
                const file=e.currentTarget.files?.[0]
                if (!file) return
                const form=new FormData()
                form.set('file',file); form.set('src',row.src)
                void action('repair',form)
                e.currentTarget.value=''
              }}/></label>
          </div>}
        </div>)}
      </div>
    </details>
  }

  return <section className="space-y-4 text-slate-800 dark:text-slate-100">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-black">图片托管</h2>
        <p className="mt-1 text-xs leading-6 text-slate-500 dark:text-slate-400">首选图床须完整同步。备用图床按顺序接替加载失败的图片。</p>
      </div>
      <button className={button} disabled={locked} onClick={()=>action('scan')}><RotateCw size={14}/>扫描线上图片</button>
    </div>
    {(notice || busy) && <p role="status" className="rounded-xl bg-slate-100 p-3 text-sm dark:bg-slate-800">{busy ? '正在处理，请稍候…' : notice}</p>}
    {info && <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-teal-50 p-4 dark:bg-teal-900/30">
        <div className="text-xs leading-6"><b>本地首选　{info.order[0] ? hosts[info.order[0]][0] : '等待首次同步'}</b>
          <p>{changed ? '保存前会自动补齐新首选，失败保留原排序。' : '仅同步已发布图片。设置随下次源码发布上线。'}</p>
        </div>
        <button className={primary} disabled={locked || !changed || !order.length} onClick={()=>action('providers',{order},'PUT')}>验证并保存排序</button>
      </div>
      {info.published && <div className="text-xs leading-6">上次扫描 · {info.published.version.slice(0,8)} · {info.published.refs.length} 个图片引用（映射不代表实时可读）</div>}
      {info.published?.known && info.published.order?.includes('vercel') && info.published.refs.some(r=>!r.providers.includes('vercel')) &&
        <details className="rounded-xl bg-amber-100 p-3 text-sm text-amber-950">
          <summary>⚠ 线上缺少站内备用图，下次发布重试</summary>
          {info.published.refs.filter(r=>!r.providers.includes('vercel')).map(r=><p key={r.src} className="break-all">{r.src}</p>)}
        </details>}
      {info.lastPublish?.some(row=>row.status==='pending') && <div role="alert" className="rounded-xl bg-amber-100 p-3 text-amber-950">
        ⚠ 上次发布检查有未完成的备份，主图仍可用
        {details(info.lastPublish.filter(row=>row.status==='pending'),'待补备份')}
      </div>}
      {details((info.lastPublish || []).filter(row=>['uploaded','reused','verified'].includes(row.status)),'最近发布检查 · 图片结果')}
      {job && <aside role="status" className="rounded-2xl border border-slate-200 p-4 text-xs space-y-2 dark:border-slate-700">
        <div className="flex items-center justify-between gap-3"><b>{hosts[job.provider][0]} · {job.message}</b>
          {running ? <button className={button} onClick={()=>action('jobs/'+job.id+'/cancel')}>取消</button>
            : job.state!=='done' && <button disabled={locked} className={button} onClick={()=>action('jobs/'+job.id+'/retry')}>断点续传</button>}
        </div>
        <progress className="w-full accent-teal-600" value={job.results.length} max={job.total || 1}/>
        <p>{job.results.length} / {job.total}　完成 {job.results.filter(x=>!['failed','reused'].includes(x.status)).length}　复用 {job.results.filter(x=>x.status==='reused').length}　失败 {job.results.filter(x=>x.status==='failed').length}</p>
      </aside>}
      {details(info.publishFailures,'发布检查未通过')}
      {[...order,...(Object.keys(hosts) as Host[]).filter(x=>!order.includes(x))].map(id=>{
        const i=order.indexOf(id), configured=info.configured[id], report=info.reports[id], test=info.tests[id]
        const rows=report?.results || []
        const completed=rows.filter(row=>row.status!=='failed').length
        const total=rows.length
        const online=info.published?.known ? info.published.refs.filter(ref=>ref.providers.includes(id)).length : undefined
        const percent=online && info.published?.refs.length ? Math.round(online*100/info.published.refs.length) : 0
        return <article key={id} className={'rounded-2xl border p-5 shadow-sm bg-white/70 dark:bg-slate-900/70 '+(i===0?'border-teal-400':'border-slate-200 dark:border-slate-700')}>
          <div className="flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-xl p-3 bg-teal-50 text-teal-700 dark:bg-teal-900 dark:text-teal-200">{i===0?<ShieldCheck size={21}/>:<Cloud size={21}/>}</div>
              <div><h3 className="font-bold">{hosts[id][0]} <span className="text-xs text-teal-700 dark:text-teal-300">{i===0 ? '首选' : i<0 ? '未启用' : '第 '+(i+1)+' 位'}</span></h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{hosts[id][1]} · {configured ? id==='vercel'?'无需密钥':'已配置':'未配置'}</p></div>
            </div>
            <div className="flex flex-wrap gap-1">
              {i>=0 ? <>
                <button className={button} disabled={locked || i===0} aria-label={'上移 '+hosts[id][0]} onClick={()=>move(id,i-1)}><ArrowUp size={14}/></button>
                <button className={button} disabled={locked || i===order.length-1} aria-label={'下移 '+hosts[id][0]} onClick={()=>move(id,i+1)}><ArrowDown size={14}/></button>
                {i>0 && <button className={button} disabled={locked || !configured} onClick={()=>move(id,0)}>设为首选</button>}
                {i>0 && <button className={button} disabled={locked} onClick={()=>setOrder(order.filter(p=>p!==id))}>停用</button>}
              </>:<button className={button} disabled={locked || !configured} onClick={()=>move(id,order.length)}>启用</button>}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs">
            <b>线上映射 {online===undefined ? '未知，请重新扫描' : online+' / '+info.published?.refs.length+' · '+percent+'%'}</b>
            {report && <span>上次同步 {report.version.slice(0,8)} · {completed}/{total}
              {info.published && report.version!==info.published.version && '（历史版本）'}</span>}
          </div>
          <div className="mt-2 mb-3 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700"><div className="h-full rounded-full bg-teal-500" style={{width:percent+'%'}}/></div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
            <span>同步 {stamp(report?.time)}</span><span>测试 {stamp(test?.time)}</span>
            {test && <span className={test.success?'text-teal-600':'text-rose-500'}>{test.message}</span>}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className={button} disabled={locked || !configured} onClick={()=>action('test',{provider:id})}><Check size={14}/>测试可用性</button>
            <button className={primary} disabled={locked || !configured} onClick={()=>action('sync',{provider:id})}>一键同步</button>
          </div>
          {details(rows.filter(row=>row.status==='failed'),'缺图与修复')}
          {details(rows.filter(row=>row.status!=='failed'),'查看同步详情')}
        </article>
      })}
      <details className="rounded-2xl bg-slate-100 p-4 text-xs leading-6 dark:bg-slate-800">
        <summary className="cursor-pointer font-bold">凭据、手机发布与测试说明</summary>
        <p>本机 Imgli 读取 IMGLI_TOKEN 环境变量。Lsky 读取本机环境变量 LSKY_URL 和 LSKY_TOKEN，地址请填写 HTTPS 根域名。配置后重新启动控制台。</p>
        <p>可选云端补图需在 Vercel 的 Production 环境设置 BLOG_UPLOAD_REPO（账号/仓库）和仅上传密钥 IMGLI_TOKEN。使用 Lsky 作为首选时添加对应的两个变量。构建命令使用 npm run build。</p>
        <p>远程测试会公开上传一张小测试图。Vercel 仅检查静态文件和目录。同步、测试和保存排序均不会触发部署。</p>
      </details>
    </>}
  </section>
}
