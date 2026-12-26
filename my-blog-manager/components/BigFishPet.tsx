'use client';

import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { useService } from '../lib/useService';
import { requestPetReply } from '../lib/petChat';
import actions from '../data/fishActions.json';
import FishStickers from './FishStickers';
import { hideFish, useFishVisibility } from './FishVisibility';
import { useVisibleClips } from './fishClips';
import BigFishAnimation from './BigFishAnimation';
import { watchFishPlacement } from './fishPlacement';

type Position = { x: number; y: number };
type Todo = { id: string; text: string; done: boolean };
type Preferences = { actions?: string[]; manualActions?: string[]; actionSeconds?: number; clickEnabled?: boolean; todoEnabled?: boolean; whisperEnabled?: boolean; whisperMinutes?: number; bigFishSize?: string };
// Size the draggable box to the character, not the transparent video frame.
const fishSizes = {
  regular: 'w-[60px] md:w-[82px]',
  large: 'w-[94px] md:w-[134px]',
  'extra-large': 'w-[108px] md:w-[162px]',
};
const initialPosition = { x: 1, y: 1 };
const positionKey = 'xhblogs:big-fish:position';
const todosKey = 'xhblogs:big-fish:todos';
const whispers = ['累了就歇一会儿吧。', '咕噜咕噜，记得喝水！', '慢慢来，今天也有进展。', '我就在这里陪你。'];
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const panelStyle = 'absolute w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-3 text-slate-800 shadow-xl dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';
const inputStyle = 'min-w-0 flex-1 rounded-lg border border-slate-300 bg-transparent px-2 py-1.5 text-sm dark:border-slate-600';
const submitStyle = 'rounded-lg bg-indigo-600 px-3 text-sm font-bold text-white disabled:opacity-50';

function PetAction({ kind, expanded, onClick }: { kind: 'chat' | 'todo'; expanded: boolean; onClick: () => void }) {
  const label = (expanded ? '关闭' : '') + (kind === 'chat' ? '聊天' : '待办');
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-expanded={expanded}
      aria-controls={expanded ? 'big-fish-' + kind : undefined}
      className={'group relative grid h-11 w-11 place-items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 '
        + (expanded ? 'bg-indigo-500 text-white shadow-sm shadow-indigo-500/40'
          : 'text-slate-600 hover:bg-indigo-100 hover:text-indigo-700 dark:text-slate-200 dark:hover:bg-indigo-400/20 dark:hover:text-white')}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"
        aria-hidden="true" className="h-[19px] w-[19px]">
        {kind === 'chat' ? (
          <path d="M20.5 11.5a7.5 7.5 0 0 1-7.5 7.5H8.8l-4.3 2v-5.2A7.5 7.5 0 0 1 10 4h3a7.5 7.5 0 0 1 7.5 7.5ZM8.5 10h7M8.5 13h4" />
        ) : (
          <path d="M9 5H6.5A1.5 1.5 0 0 0 5 6.5v13A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-13A1.5 1.5 0 0 0 17.5 5H15M9 11l1.25 1.25L12.5 10m1.75 2h1.5m-6.75 4h6.75M10 3h4a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
        )}
      </svg>
      <span aria-hidden="true" className="pointer-events-none absolute right-full mr-2 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-xs font-medium text-white shadow-sm group-hover:block group-focus-visible:block">
        {label}
      </span>
    </button>
  );
}

function readLocal(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
}
function saveLocal(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Keep the current session usable. */ }
}

export default function BigFishPet({ preferences }: { preferences: Preferences }) {
  const visible = useFishVisibility();
  return visible ? <ActiveFish preferences={preferences} /> : null;
}

function ActiveFish({ preferences }: { preferences: Preferences }) {
  const chatEnabled = useService('/api/chat');
  const [reaction, setReaction] = useState(0);
  const [tucked, tuck] = useState(false);
  const [hover, setHover] = useState(false);
  const [activity, wake] = useState(0);
  const [hint, setHint] = useState('');
  const lastHint = useRef(-Infinity);
  const [action, setAction] = useState<typeof actions[number] | null>(null);
  const lastAction = useRef('');
  function reveal() { tuck(false); wake(n=>n+1); }
  const [panel, setPanel] = useState<'chat' | 'todo' | null>(null);
  const [menu, setMenu] = useState(false);
  const [expanded, expand] = useState(false);
  const [stickers, setStickers] = useState(0);
  const [tilt, setTilt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'playing' | 'error'>('loading');
  const list = useVisibleClips(menu && expanded);
  const strokes = useRef(0);
  const lastStroke = useRef(0);
  const heart = useRef<HTMLSpanElement>(null);
  const [manual, playManual] = useState<typeof actions[number] | null>(null);
  const allowed = actions.filter(a => !preferences.manualActions || preferences.manualActions.includes(a.id));
  const hold = useRef(0);
  const tap = useRef(0);
  const lastTap = useRef(-Infinity);
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [position, setPosition] = useState(initialPosition);
  const [dragging, setDragging] = useState(false);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [todoText, setTodoText] = useState('');
  const [whisper, setWhisper] = useState('');
  const region = useRef<HTMLDivElement>(null);
  const pet = useRef<HTMLDivElement>(null);
  const positionRef = useRef(initialPosition);
  const drag = useRef<{ id: number; x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const moved = useRef(false);
  const lineIndex = useRef(0);

  useEffect(() => {
    const saved = readLocal(positionKey) as Position | null;
    if (typeof saved?.x === 'number' && typeof saved.y === 'number' && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
      positionRef.current = { x: clamp(saved.x), y: clamp(saved.y) };
      setPosition(positionRef.current);
    }
    const list = readLocal(todosKey);
    if (Array.isArray(list)) setTodos(list.filter(item => typeof item?.id === 'string' && typeof item.text === 'string' && typeof item.done === 'boolean'));
  }, []);

  function openMenu() {
    clearTimeout(hold.current);
    clearTimeout(tap.current);
    lastTap.current = -Infinity;
    reveal();
    setPanel(null);
    setHint('');

    expand(false);
    setMenu(true);
  }
  function selectAction(item: typeof actions[number]) {
    setMenu(false);
    setAction(null);
    setStatus('loading');
    playManual({ ...item });
    reveal();
  }
  function respond(stroke = false) {
    if (preferences.clickEnabled === false) return;
    setReaction(n => n+1);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      heart.current?.animate([
        { opacity: 0, transform: 'translateY(0) scale(.4)' },
        { opacity: 1, transform: 'translateY(-14px) scale(1.15)', offset: .32 },
        { opacity: 0, transform: 'translateY(-40px) scale(.85)' },
      ], { duration: 850 });
    }
    if (performance.now() - lastHint.current < 3500) return;
    lastHint.current = performance.now();
    const lines = stroke ? ['再摸一下嘛～','舒服得冒泡啦！','呼噜呼噜～'] : ['咕噜！收到一枚摸摸～','嘿嘿，被你捉到啦！','鲸天也喜欢你！'];
    setHint(lines[Math.floor(Math.random()*lines.length)]);
  }
  function touchFish() {
    if (moved.current) return;
    const now = performance.now();
    if (now - lastTap.current < 330) return openMenu();
    lastTap.current = now;
    if (preferences.clickEnabled !== false) {
      tap.current = window.setTimeout(() => respond(), 330);
    }
  }
  useEffect(() => () => { clearTimeout(tap.current); clearTimeout(hold.current); }, []);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => { if (!pet.current?.contains(e.target as Node)) setMenu(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('pointerdown', close, true);
    document.addEventListener('focusin', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close, true);
      document.removeEventListener('focusin', close);
      document.removeEventListener('keydown', escape);
    };
  }, [menu]);
  useEffect(() => {
    if (!manual || status === 'loading') return;
    const timer = window.setTimeout(() => playManual(null), status === 'playing' ? manual.duration : 9000);
    return () => clearTimeout(timer);
  }, [manual, status]);
  const busy = !!(panel || menu || manual);

  // Snap only the idle visual to its nearest edge, leaving the saved drag position intact.
  const edge = position.x <= .04 ? -1 : position.x >= .96 ? 1 : 0;
  const hidden = tucked && !!edge && !busy && !dragging && !hover;
  useEffect(() => {
    if (!edge || busy || dragging || hover) return;
    const timer = window.setTimeout(() => { if (!drag.current) tuck(true); }, 15000);
    return () => clearTimeout(timer);
  }, [edge, busy, dragging, hover, activity, position]);

  useEffect(() => {
    if (!pet.current || dragging) return;
    return watchFishPlacement(pet.current, () => {
      if (hidden) reveal();
      if (performance.now() - lastHint.current < 3500) return;
      lastHint.current = performance.now();
      const lines=['诶？你要点的是下面那个呀！','好啦好啦，借你穿过去一下～','被发现啦！我只是在这里摸鱼～','哎呀，挡住你啦！我可没有变胖哦～'];
      setHint(lines[Math.floor(Math.random()*lines.length)]);
    });
  }, [dragging, hidden, chatEnabled, preferences.todoEnabled, preferences.bigFishSize, position]);
  useEffect(() => {
    if (!hint) return;
    const id=window.setTimeout(()=>setHint(''),3000);
    return ()=>clearTimeout(id);
  },[hint]);

  useEffect(() => {
    setAction(null);
    if (hidden || dragging || busy) return;
    const pool=actions.filter(a=>!preferences.actions || preferences.actions.includes(a.id));
    if (!pool.length) return;
    let done=0;
    const timer=window.setInterval(()=>{
      if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const options=pool.filter(a=>pool.length===1 || a.id!==lastAction.current);
      const next=options[Math.floor(Math.random()*options.length)];
      lastAction.current=next.id;
      setAction(next);
      done=window.setTimeout(()=>setAction(null),next.duration);
    },Math.max(12,preferences.actionSeconds || 30)*1000);
    return ()=>{ clearInterval(timer); clearTimeout(done); };
  },[preferences.actions,preferences.actionSeconds,hidden,dragging,busy,reaction]);

  useEffect(() => {
    if (!preferences.whisperEnabled || busy || dragging || hidden) {
      setWhisper('');
      return;
    }
    let dismiss: ReturnType<typeof setTimeout> | undefined;
    const minutes = [1, 5, 10].includes(preferences.whisperMinutes ?? 0) ? preferences.whisperMinutes! : 5;
    const timer = setInterval(() => {
      if (document.hidden) return;
      setWhisper(whispers[lineIndex.current++ % whispers.length]);
      clearTimeout(dismiss);
      dismiss = setTimeout(() => setWhisper(''), 6500);
    }, minutes * 60_000);
    return () => {
      clearInterval(timer);
      clearTimeout(dismiss);
    };
  }, [preferences.whisperEnabled, preferences.whisperMinutes, busy, dragging, hidden]);

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || !pet.current) return;
    clearTimeout(hold.current);
    if (event.pointerType !== 'mouse') hold.current = window.setTimeout(() => {
      if (drag.current && !moved.current) { moved.current = true; drag.current = null; openMenu(); }
    }, 500);
    reveal();
    const rect = pet.current.getBoundingClientRect();
    moved.current = false;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!drag.current && event.pointerType === 'mouse' && !event.buttons && !busy) {
      const now = performance.now();
      if (now - lastStroke.current > 350) strokes.current = 0;
      lastStroke.current = now;
      strokes.current += Math.hypot(event.movementX, event.movementY);
      if (strokes.current > 110) {
        strokes.current = 0;
        respond(true);
      }
    }
    const start = drag.current;
    if (!start || start.id !== event.pointerId || !region.current || !pet.current) return;
    if (!moved.current && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 5) return;
    if (!moved.current) {
      clearTimeout(hold.current);
      clearTimeout(tap.current);
      lastTap.current = -Infinity;
      setMenu(false);
      moved.current = true;
      setDragging(true);
      setWhisper('');
    }
    const bounds = region.current.getBoundingClientRect();
    const rect = pet.current.getBoundingClientRect();
    const next = {
      x: clamp((event.clientX - start.offsetX - bounds.left) / Math.max(1, bounds.width - rect.width)),
      y: clamp((event.clientY - start.offsetY - bounds.top) / Math.max(1, bounds.height - rect.height)),
    };
    setTilt(Math.max(-14, Math.min(14, (event.clientX - start.x) / 4)));
    positionRef.current = next;
    setPosition(next);
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.id !== event.pointerId) return;
    clearTimeout(hold.current);
    drag.current = null;
    setTilt(0);
    setDragging(false);
    if (moved.current) saveLocal(positionKey, positionRef.current);
  }

  function togglePanel(target: 'chat' | 'todo') {
    setWhisper('');
    setMenu(false);
    setPanel(previous => previous === target ? null : target);
  }

  function updateTodos(list: Todo[]) {
    setTodos(list);
    saveLocal(todosKey, list);
  }

  function addTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = todoText.trim();
    if (!text || todos.length >= 50) return;
    updateTodos([...todos, { id: crypto.randomUUID(), text, done: false }]);
    setTodoText('');
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = message.trim();
    if (!text || sending) return;
    setSending(true);
    setReply('');
    try {
      setReply(await requestPetReply(text));
      setMessage('');
    } catch {
      setReply('暂时没收到回复。请检查博客的 AI 设置，或稍后再试。');
    } finally {
      setSending(false);
    }
  }

  const placement = position.y >= 0.5 ? 'bottom-full mb-2' : 'top-full mt-2';
  const panelPosition = { left: position.x * 100 + '%', transform: 'translateX(' + (-position.x * 100) + '%)' };
  const size = preferences.bigFishSize === 'regular' || preferences.bigFishSize === 'extra-large' ? preferences.bigFishSize : 'large';

  return (
    <div ref={region} className="pointer-events-none fixed [--inset:12px] md:[--inset:20px] inset-y-4 inset-x-3 md:inset-x-5 z-40">
      <FishStickers count={stickers} />
      <div ref={pet} data-site-pet="big-fish" data-tucked={hidden}
        onPointerEnter={e=>{ if(e.pointerType==='mouse') {setHover(true); reveal();} }}
        onPointerLeave={e=>{ if(e.pointerType==='mouse') setHover(false); }}
        onFocusCapture={reveal}
        className={'pointer-events-none absolute aspect-[4/5] max-h-full max-w-full ' + fishSizes[size]
          + (!dragging ? ' motion-safe:transition-transform motion-safe:duration-300' : '')}
        style={{ left: hidden ? (edge<0?'0%':'100%') : position.x*100+'%', top: position.y*100+'%',
          transform: 'translate(' + (hidden ? (edge<0?'calc(-70% - var(--inset))':'calc(-30% + var(--inset))') : -position.x*100+'%') + ',' + -position.y*100+'%)' }}>
        {menu && (
          <div role="group" aria-label="大肥鱼互动" style={panelPosition}
            className={'pointer-events-auto absolute z-30 max-h-[min(42dvh,21rem)] w-48 max-w-[90vw] overflow-y-auto overscroll-contain rounded-2xl border border-white/50 bg-white/90 p-1.5 text-sm text-slate-800 shadow-xl backdrop-blur-xl dark:border-white/20 dark:bg-slate-900/90 dark:text-white '+placement}>
            <button type="button" className="flex w-full items-center gap-2 rounded-xl bg-indigo-400/10 px-2 py-2 text-left font-bold hover:bg-indigo-400/20"
              onClick={() => {setMenu(false); setStickers(n => n + 1);}}>
              <span className="size-9 overflow-hidden rounded-full border-2 border-white bg-sky-100 shadow-sm">
                <img src="/pets/xhblogs-big-fish/poster.png" alt="" className="size-full scale-[2.5] object-contain" />
              </span>厉害了我的鲸！
            </button>
            {!!allowed.length && <>
              <button type="button" aria-expanded={expanded} onClick={()=>expand(v=>!v)}
                className="flex w-full justify-between rounded-xl p-3 text-left hover:bg-indigo-400/20">
                动作 <span aria-hidden="true">{expanded?'▾':'▸'}</span>
              </button>
              {expanded && <div ref={list} className="ml-3 max-h-[min(24dvh,12rem)] overflow-y-auto overscroll-contain border-l border-indigo-400/40 pl-1">
                {allowed.map(a=><button type="button" key={a.id} data-clip={a.id} aria-pressed={manual?.id === a.id}
                  className="block w-full rounded-lg px-3 py-2.5 text-left hover:bg-indigo-400/20 aria-pressed:bg-indigo-400/20"
                  onClick={()=>selectAction(a)}>{a.name}</button>)}
              </div>}
            </>}
            <button type="button" className="w-full rounded-xl border-t border-slate-400/20 p-3 text-left text-slate-500 hover:bg-indigo-400/10 dark:text-slate-300"
              onClick={hideFish}>隐藏大肥鱼</button>
          </div>
        )}
        {manual && !menu && !panel && <div role="status" style={panelPosition}
          className={'absolute z-20 w-max rounded-2xl bg-white/95 px-3 py-2 text-xs font-bold text-indigo-700 shadow-md dark:bg-slate-800 dark:text-indigo-200 '+placement}>
          {manual.name} · {status === 'loading' ? '准备中…' : status === 'playing' ? '表演中' :
            <button type="button" className="pointer-events-auto underline" onClick={() => selectAction(manual)}>加载失败，重试</button>}
        </div>}
        {panel === 'chat' && (
          <form id="big-fish-chat" onSubmit={send} className={panelStyle + ' pointer-events-auto ' + placement} style={panelPosition}>
            <label htmlFor="big-fish-message" className="mb-2 block text-sm font-bold">和大肥鱼聊天</label>
            <div className="flex gap-2">
              <input id="big-fish-message" value={message} onChange={event => setMessage(event.target.value)}
                placeholder="说点什么…" maxLength={500} disabled={sending} autoFocus className={inputStyle} />
              <button type="submit" disabled={sending || !message.trim()} className={submitStyle}>发送</button>
            </div>
            <p role="status" className="mt-2 max-h-28 overflow-auto whitespace-pre-wrap break-words text-sm">{sending ? '正在想…' : reply}</p>
          </form>
        )}
        {panel === 'todo' && preferences.todoEnabled && (
          <section id="big-fish-todo" aria-label="本地待办" className={panelStyle + ' pointer-events-auto ' + placement} style={panelPosition}>
            <form onSubmit={addTodo}>
              <label htmlFor="big-fish-todo-text" className="mb-2 block text-sm font-bold">本地待办</label>
              <div className="flex gap-2">
                <input id="big-fish-todo-text" value={todoText} onChange={event => setTodoText(event.target.value)} maxLength={120}
                  placeholder="新增一件待办…" className={inputStyle} />
                <button type="submit" disabled={!todoText.trim() || todos.length >= 50} className={submitStyle}>添加</button>
              </div>
            </form>
            {todos.length === 0 && <p className="mt-2 text-sm">还没有待办。</p>}
            <ul className="mt-2 max-h-28 space-y-2 overflow-auto">
              {todos.map(todo => (
                <li key={todo.id} className="flex items-start gap-2 text-sm">
                  <label className="flex min-w-0 flex-1 items-start gap-2 break-all">
                    <input type="checkbox" checked={todo.done} onChange={() => updateTodos(todos.map(item => item.id === todo.id ? { ...item, done: !item.done } : item))} className="mt-1 accent-indigo-600" />
                    <span className={todo.done ? 'line-through opacity-60' : ''}>{todo.text}</span>
                  </label>
                  <button type="button" aria-label={'删除待办：' + todo.text} onClick={() => updateTodos(todos.filter(item => item.id !== todo.id))} className="shrink-0 text-xs text-indigo-600 dark:text-indigo-300">删除</button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!hidden && !busy && !dragging && (hint || (preferences.whisperEnabled && whisper)) && (
          <p role="status" className={panelStyle + ' pointer-events-none text-sm [body:has([data-volume-panel])_&]:-translate-y-20 ' + placement} style={panelPosition}>{hint || whisper}</p>
        )}
        {!hidden && (chatEnabled || preferences.todoEnabled) && (
          <div role="group" data-fish-hit aria-label="大肥鱼快捷操作"
            className={'pointer-events-auto absolute top-1/2 z-10 flex -translate-y-1/2 flex-col gap-0.5 rounded-full border border-white/70 bg-white/85 p-1 shadow-lg shadow-slate-950/10 backdrop-blur-md dark:border-white/15 dark:bg-slate-900/75 '
              + (position.x >= 0.5 ? 'right-full mr-2' : 'left-full ml-2')}>
            {chatEnabled && <PetAction kind="chat" expanded={panel === 'chat'} onClick={() => togglePanel('chat')} />}
            {preferences.todoEnabled && <PetAction kind="todo" expanded={panel === 'todo'} onClick={() => togglePanel('todo')} />}
          </div>
        )}
        <BigFishAnimation reaction={reaction} action={action?.id} manual={manual ?? undefined} tilt={tilt} onStatus={setStatus} />
        <span ref={heart} aria-hidden="true" className="absolute right-[15%] top-[10%] text-2xl text-pink-400 opacity-0 drop-shadow">♥</span>
        <button type="button" data-fish-hit aria-label="摸摸大肥鱼，也可以拖动"
          onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={finishDrag}
          onPointerCancel={finishDrag} onLostPointerCapture={finishDrag}
          aria-expanded={menu}
          onPointerEnter={e=>{
            if (e.pointerType==='mouse' && !e.buttons && !panel && !menu) {
              clearTimeout(hold.current);
              hold.current=window.setTimeout(openMenu,1200);
            }
          }}
          onPointerLeave={e=>{if(e.pointerType==='mouse') clearTimeout(hold.current);}}
          onContextMenu={e=>{e.preventDefault();if(!dragging){moved.current=true;drag.current=null;openMenu();}}}
          onDoubleClick={e=>{e.preventDefault(); if(!moved.current) openMenu();}}
          onClick={e=>{if(e.detail===0) openMenu(); else touchFish();}}
          className="pointer-events-auto absolute inset-0 h-full w-full touch-none select-none rounded-[50%] cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-indigo-500" />
      </div>
    </div>
  );
}
