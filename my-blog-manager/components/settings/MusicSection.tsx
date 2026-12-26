import { GripVertical, ChevronUp, ChevronDown, Trash2 } from "lucide-react";
import { motion, AnimatePresence, Reorder, useDragControls } from 'framer-motion';

function Track({id,index,count,detail,move,remove}:any) {
  const controls=useDragControls();
  const btn='grid size-8 shrink-0 place-items-center rounded-lg hover:bg-indigo-100/70 disabled:opacity-25 dark:hover:bg-slate-700';
  return <Reorder.Item value={id} dragListener={false} dragControls={controls}
    whileDrag={{scale:1.02,zIndex:2}} className="relative flex items-center gap-1 rounded-2xl border border-white/30 bg-white/80 p-2 dark:bg-slate-800">
    <button type="button" aria-label={'拖动第'+(index+1)+'首'} className={btn+' touch-none cursor-grab active:cursor-grabbing'}
      onPointerDown={event=>controls.start(event)}><GripVertical size={18}/></button>
    {detail?.cover && <img src={detail.cover} alt="" draggable={false} className="hidden size-10 rounded-lg object-cover sm:block" />}
    <div className="min-w-0 flex-1 px-1">
      <p className="truncate text-sm font-bold">{detail?.name || '正在解析…'}</p>
      <p className="truncate text-xs text-slate-500">{detail?.artist} #{id}</p>
    </div>
    <button type="button" aria-label="上移" disabled={!index} className={btn} onClick={()=>move(index,-1)}><ChevronUp size={17}/></button>
    <button type="button" aria-label="下移" disabled={index===count-1} className={btn} onClick={()=>move(index,1)}><ChevronDown size={17}/></button>
    <button type="button" aria-label="移除" className={btn+' text-rose-500'} onClick={()=>remove(index)}><Trash2 size={16}/></button>
  </Reorder.Item>;
}

export default function MusicSection({ formData, handleUpdate, pushToQueue, musicDetails, queryMusic, queryLoading, queryResult, confirmAddMusic, removeSong }: any) {
  return (
    <motion.section initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} className="bg-white/40 dark:bg-slate-900/40 backdrop-blur-2xl border border-white/50 dark:border-slate-800/50 rounded-[40px] p-3 sm:p-8 shadow-2xl">
      <h2 className="text-xl font-black text-slate-800 dark:text-white mb-8">🎵 歌单管理与查询</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="space-y-3">
          <p className="text-[10px] font-black text-slate-400 uppercase ml-1 mb-4">当前绑定的网易云 ID ({formData.cloudMusicIds.length})</p>
          <p className="text-xs text-slate-500">拖动左侧手柄或点击箭头排序，完成后暂存。</p>
          <Reorder.Group axis="y" layoutScroll values={formData.cloudMusicIds}
            onReorder={ids=>handleUpdate('cloudMusicIds',ids)} className="max-h-[430px] space-y-2 overflow-y-auto p-1">
            {formData.cloudMusicIds.map((id:string,index:number)=>
              <Track key={id} id={id} index={index} detail={musicDetails[id]} count={formData.cloudMusicIds.length}
                remove={removeSong} move={(from:number,delta:number)=>{
                  const ids=[...formData.cloudMusicIds];
                  ids.splice(from+delta,0,ids.splice(from,1)[0]);
                  handleUpdate('cloudMusicIds',ids);
                }}/>)}
          </Reorder.Group>
        </div>

        <div className="bg-slate-100/50 dark:bg-slate-800/50 rounded-3xl p-6 space-y-6">
          <p className="text-[10px] font-black text-slate-400 uppercase">校验并添加新 ID</p>
          <div className="flex gap-2">
            <input type="text" placeholder="输入歌曲 ID" value={formData.newMusicId} onChange={e => handleUpdate('newMusicId', e.target.value)} className="flex-1 bg-white dark:bg-slate-900 border-none rounded-2xl px-4 py-3 text-sm outline-none shadow-sm" />
            <button onClick={queryMusic} disabled={queryLoading} className="px-6 py-3 bg-pink-500 text-white rounded-2xl text-xs font-black shadow-lg shadow-pink-500/20 disabled:opacity-50">
              {queryLoading ? "请求中..." : "真实查询"}
            </button>
          </div>

          <AnimatePresence>
            {queryResult && !queryResult.error && (
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="p-3 bg-white dark:bg-slate-900 rounded-2xl border-2 border-green-500/30 flex justify-between items-center shadow-xl">
                <div className="flex items-center gap-3">
                  <img src={queryResult.cover} alt="cover" className="w-10 h-10 rounded-lg object-cover" />
                  <div>
                    <p className="text-[10px] font-black text-green-600">获取成功</p>
                    <p className="text-xs font-bold line-clamp-1">{queryResult.name}</p>
                  </div>
                </div>
                <button onClick={confirmAddMusic} className="px-3 py-2 bg-green-500 text-white rounded-xl text-[10px] font-black shrink-0 hover:bg-green-600 transition-colors">存入列表</button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 【核心修复】：加上了真正的更新 key (cloudMusicIds) 和新数组 */}
          <button
            onClick={() => pushToQueue('网易云歌单', 'cloudMusicIds', formData.cloudMusicIds)}
            className="w-full py-4 bg-indigo-500 text-white rounded-2xl text-sm font-black shadow-xl mt-4 active:scale-95 transition-all"
          >
            暂存音乐修改
          </button>
        </div>
      </div>
    </motion.section>
  );
}