type Config = {repo:string; repoId:string; category:string; categoryId:string};
type Props = {
  formData:{giscusConfig:Config};
  handleUpdate:(key:string, value:Config)=>void;
  pushToQueue:(label:string,key:string,value:Config)=>void;
};

export default function CommentSection({formData,handleUpdate,pushToQueue}:Props) {
  const config=formData.giscusConfig;
  const labels={repo:'公开评论仓库',repoId:'仓库 ID',category:'讨论分类',categoryId:'分类 ID'};
  return <section className="rounded-3xl border border-white/50 bg-white/60 p-6 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/70">
    <h2 className="text-xl font-bold">Giscus 评论与留言板</h2>
    <p className="my-3 text-sm leading-6">使用独立的 GitHub Discussions 仓库。文章、杂谈、每条说说和留言板各有独立讨论。四项留空将隐藏评论。控制台仅预览，不写入公开评论。</p>
    <div className="grid gap-4 sm:grid-cols-2">
      {(Object.keys(labels) as (keyof Config)[]).map(k=><label className="text-sm" key={k}>{labels[k]}
        <input value={config[k]} spellCheck={false} onChange={e=>handleUpdate('giscusConfig',{...config,[k]:e.target.value})}
          className="mt-2 block w-full rounded-xl border border-white/40 bg-white/60 p-3 dark:bg-slate-800"/>
      </label>)}
    </div>
    <div className="mt-6 flex flex-wrap items-center gap-4 text-sm">
      <button className="rounded-xl bg-indigo-600 px-5 py-3 font-bold text-white" onClick={()=>pushToQueue('评论系统','giscusConfig',config)}>暂存评论设置</button>
      <a href="https://giscus.app/zh-CN" target="_blank" rel="noreferrer">核对公开参数 ↗</a>
    </div>
  </section>;
}
