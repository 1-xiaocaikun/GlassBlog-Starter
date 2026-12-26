type Rect = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
const controls = 'button,a[href],input,select,textarea,label,summary,iframe,[role="button"],[role="slider"],[role="link"],[data-pet-obstacle]';

export function hitFish(r: Rect, x: number, y: number) {
  return ((x-r.left)/r.width*2-1)**2 + ((y-r.top)/r.height*2-1)**2 <= 1;
}

// Clip only the invisible pointer targets. Rectangles are subtracted in strips
// so nested controls never cancel each other's holes. Native gestures survive.
export function hitMask(box: Rect, obstacles: Rect[]) {
  const cuts = obstacles.map(r => ({
    left: Math.max(0, r.left - box.left), right: Math.min(box.width, r.left+r.width-box.left),
    top: Math.max(0, r.top-box.top), bottom: Math.min(box.height, r.top+r.height-box.top),
  })).filter(r => r.right>r.left && r.bottom>r.top);
  if (!cuts.length) return '';
  const xs = [...new Set([0, box.width, ...cuts.flatMap(c=>[c.left,c.right])])].sort((a,b)=>a-b);
  let path = '';
  for (let i=1; i<xs.length; i++) {
    const x=xs[i-1], end=xs[i];
    let y=0;
    const include = (bottom: number) => {
      if (bottom>y) path += 'M'+x+' '+y+'H'+end+'V'+bottom+'H'+x+'Z';
    };
    for (const cut of cuts.filter(c => c.left<end && c.right>x).sort((a,b)=>a.top-b.top)) {
      include(cut.top);
      y=Math.max(y,cut.bottom);
    }
    include(box.height);
  }
  return path ? 'path("'+path+'")' : 'inset(50%)';
}

export function watchFishPlacement(pet: HTMLElement, hint: () => void) {
  let frame=0;
  let transitionUntil=0;
  const targets = Array.from(pet.querySelectorAll<HTMLElement>('[data-fish-hit]'));
  function update() {
    frame=0;
    const bounds=pet.getBoundingClientRect();
    const obstacles: DOMRect[]=[];
    for (const el of document.querySelectorAll<HTMLElement>(controls)) {
      if (pet.contains(el)) continue;
      const rect=el.getBoundingClientRect();
      if (rect.right<bounds.left-60 || rect.left>bounds.right+60 ||
          rect.bottom<bounds.top || rect.top>bounds.bottom || !rect.width || !rect.height) continue;
      const style=getComputedStyle(el);
      if (style.visibility==='hidden' || style.pointerEvents==='none') continue;
      obstacles.push(...Array.from(el.getClientRects()));
    }
    if (performance.now()<transitionUntil) schedule();
    for (const target of targets) {
      const mask=hitMask(target.getBoundingClientRect(),obstacles);
      if (target.style.clipPath!==mask) target.style.clipPath=mask;
    }
  }
  function schedule() { if (!frame) frame=requestAnimationFrame(update); }
  function transitioning(e: TransitionEvent) {
    if (e.target!==pet || e.propertyName!=='transform') return;
    transitionUntil=performance.now()+320;
    schedule();
  }
  function clicked(e: MouseEvent) {
    if (!e.detail || !(e.target instanceof Element) || pet.contains(e.target)) return;
    const control=e.target.closest(controls);
    if (!control || control.matches('input[type=range],[role=slider]')) return;
    if (!targets.some(t=>hitFish(t.getBoundingClientRect(),e.clientX,e.clientY))) return;
    // A high-level overlay (such as the mobile wheel) is already above the fish.
    const art = pet.querySelector<HTMLElement>('[data-pet-clip]');
    if (art) {
      art.style.pointerEvents='auto';
      const layers=document.elementsFromPoint(e.clientX,e.clientY);
      art.style.pointerEvents='';
      if (layers.indexOf(art)>layers.indexOf(e.target) && layers.includes(e.target)) return;
    }
    hint();
  }
  const observer=new MutationObserver(changes=>{
    if (changes.some(c=>!pet.contains(c.target))) schedule();
  });
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','open','hidden','style']});
  const resize=new ResizeObserver(schedule);
  resize.observe(document.body);
  resize.observe(pet);
  window.addEventListener('scroll',schedule,true);
  window.addEventListener('resize',schedule);
  pet.addEventListener('transitionrun',transitioning);
  document.addEventListener('transitionend',schedule,true);
  document.addEventListener('animationend',schedule,true);
  document.addEventListener('click',clicked,true);
  update();
  return ()=>{
    cancelAnimationFrame(frame);
    observer.disconnect();
    resize.disconnect();
    window.removeEventListener('scroll',schedule,true);
    window.removeEventListener('resize',schedule);
    pet.removeEventListener('transitionrun',transitioning);
    document.removeEventListener('transitionend',schedule,true);
    document.removeEventListener('animationend',schedule,true);
    document.removeEventListener('click',clicked,true);
    targets.forEach(t=>t.style.clipPath='');
  };
}
