"use client";

import {useEffect, useState} from "react";
import {syncClient} from "../syncClient";

type Target = {
  blogPath:string; sourceRepoUrl:string; sourceBranch:string; confirmed:boolean;
  message?:string; pendingSummary?:{changes:number; deletions:number};
};
type Action = 'confirm'|'pull'|'source'|'content';

async function endpoint() {
  const {api_port}=await (await fetch('/backend_config.json',{cache:'no-store'})).json();
  return 'http://127.0.0.1:'+api_port+'/api';
}

export default function RepoSection(){
  const [target,setTarget]=useState<Target>();
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  async function load(){
    const res=await fetch(await endpoint()+'/deploy/config',{cache:'no-store'});
    setTarget(await res.json());
  }
  useEffect(()=>{
    const refresh=()=>{load().catch(()=>setNotice('请通过本机启动器进入控制台。'))};
    refresh();
    window.addEventListener('blog:sync',refresh);
    return ()=>window.removeEventListener('blog:sync',refresh);
  },[]);
  async function execute(action:Action) {
    if(!target || busy)return;
    const name = target.sourceRepoUrl+' · '+target.sourceBranch;
    const message = action==='content' ? '发布文章、杂谈和说说，并同步删除已撤回内容' :
      action==='source' ? '发布网站源码、设置和选刊' :
      action==='pull' ? '合并远端和本机内容' : '确认此站点为发布目标';
    if(!window.confirm(message+'？\\n'+name))return;
    setBusy(true);setNotice('正在处理…');
    try{
      const api=await endpoint();
      const result=action==='confirm'
        ? await (await fetch(api+'/deploy/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(target)})).json()
        : await syncClient(api+(action==='pull'?'/sync/execute':'/deploy/source'),target.blogPath,action);
      setNotice(result.message);
      await load();
    }catch{setNotice('未收到结果，请先检查远端记录和控制台日志。')}
    finally{setBusy(false)}
  }
  const style='rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-40 hover:bg-indigo-500';
  return <section className="space-y-5 rounded-3xl border border-white/50 bg-white/60 p-6 shadow-xl backdrop-blur-xl dark:bg-slate-900/70">
    <h2 className="text-xl font-bold">站点仓库与发布</h2>
    <p className="text-sm">站点使用同一仓库中的 XHBlogs 目录。先在控制台更新本地并同步到站点，再选择要发布的内容。</p>
    <div className="rounded-xl bg-slate-500/10 p-4 text-sm break-all">
      <div>远端 · {target?.sourceRepoUrl || '尚未连接'}</div>
      <div>分支 · {target?.sourceBranch || '—'}</div>
      <p>{target?.message}</p>
    </div>
    <button className={style} disabled={busy || !target?.sourceRepoUrl || target?.confirmed} onClick={()=>execute('confirm')}>{target?.confirmed?'已确认目标':'确认发布目标'}</button>
    <p className="text-sm">从 GitHub 合并手机端修改时，遇到冲突可逐项选择版本。仅同步源码会更新配置和程序。发布内容会同步文章、杂谈、说说及删除操作。撤回无法消除历史提交。</p>
    {target?.pendingSummary && <p>上次核对有 {target.pendingSummary.changes} 项内容变动，其中删除 {target.pendingSummary.deletions} 项。</p>}
    <div className="flex flex-wrap gap-3">{(['pull','source','content'] as const).map((action,i)=><button key={action} className={style} disabled={!target?.confirmed||busy} onClick={()=>execute(action)}>{['合并远端内容','仅同步源码','发布内容'][i]}</button>)}</div>
    <p role="status" className="whitespace-pre-wrap break-words text-sm">{notice}</p>
  </section>
}
