'use client';

import { useEffect, useRef, useState } from 'react';
import { forgetClip, loadClip } from './fishClips';

const assets = '/pets/xhblogs-big-fish';
const corners = [3, 15, 51, 63];
const frameSize = 512;

export default function BigFishAnimation({ reaction, action, manual, onStatus, tilt }: {
  reaction: number; action?: string; manual?: {id: string};
  onStatus: (status: 'playing' | 'error') => void; tilt: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const artwork = useRef<HTMLSpanElement>(null);
  const idle = useRef<HTMLVideoElement>(null);
  const happy = useRef<HTMLVideoElement>(null);
  const playReaction = useRef<(() => void) | null>(null);
  const [mode, setMode] = useState<'poster' | 'video' | 'webp'>('poster');
  const [loaded, setLoaded] = useState<{id: string; url: string; request?: typeof manual}>();
  const current = useRef(onStatus);
  useEffect(() => { current.current = onStatus; }, [onStatus]);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (reduced || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let disposed = false;
    let drewFrame = false;
    let backup: HTMLImageElement | undefined;
    const showFallback = () => {
      if (disposed || backup) return;
      backup = new Image();
      backup.onload = () => { if (!disposed && !drewFrame) setMode('webp'); };
      backup.src = assets + '/idle.webp';
    };
    const target = canvas.current;
    const idleVideo = idle.current;
    const happyVideo = happy.current;
    const output = target?.getContext('2d', { alpha: true });
    const probe = document.createElement('canvas');
    probe.width = probe.height = 4;
    const sample = probe.getContext('2d', { alpha: true, willReadFrequently: true });
    if (!target || !output || !sample || !idleVideo || !happyVideo) {
      showFallback();
      return () => { disposed = true; };
    }
    output.globalCompositeOperation = sample.globalCompositeOperation = 'copy';
    let reacting = false;
    let showingReaction = false;
    const loadingTimeout = window.setTimeout(showFallback, 2500);
    idleVideo.muted = true;
    void idleVideo.play().catch(showFallback);

    function watch(video: HTMLVideoElement, clip: 'idle' | 'happy') {
      const videoClock = typeof video.requestVideoFrameCallback === 'function';
      let next = 0;
      let lastTime = -1;
      function tick() {
        if (disposed) return;
        if ((clip === 'happy' ? reacting : !showingReaction)
          && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
          && video.videoWidth && video.videoHeight
          && (videoClock || video.currentTime !== lastTime)) {
          lastTime = video.currentTime;
          // A decoded frame must retain some corner transparency. Hold the
          // previous good frame if a decoder returns a solid rectangle.
          sample!.drawImage(video, 0, 0, 4, 4);
          const alpha = sample!.getImageData(0, 0, 4, 4).data;
          const hasArtwork = alpha.some((value, index) => index % 4 === 3 && value > 4);
          if (hasArtwork && !corners.every(index => alpha[index] >= 250)) {
            const scale = Math.min(frameSize / video.videoWidth, frameSize / video.videoHeight);
            const w = video.videoWidth * scale;
            const h = video.videoHeight * scale;
            output!.drawImage(video, (frameSize - w) / 2, (frameSize - h) / 2, w, h);
            if (clip === 'happy') showingReaction = true;
            if (target!.dataset.clip !== clip) target!.dataset.clip = clip;
            if (!drewFrame) {
              drewFrame = true;
              window.clearTimeout(loadingTimeout);
              setMode('video');
            }
          }
        }
        schedule();
      }
      function schedule() {
        next = videoClock ? video.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
      }
      schedule();
      return () => {
        if (videoClock) video.cancelVideoFrameCallback(next);
        else cancelAnimationFrame(next);
      };
    }
    const stopIdle = watch(idleVideo, 'idle');
    const stopHappy = watch(happyVideo, 'happy');
    const finish = () => { reacting = false; showingReaction = false; };
    happyVideo.addEventListener('ended', finish);
    happyVideo.addEventListener('error', finish);
    const failed = () => {
      drewFrame = false;
      setMode(backup?.naturalWidth ? 'webp' : 'poster');
      showFallback();
    };
    idleVideo.addEventListener('error', failed);
    playReaction.current = () => {
      if (!drewFrame || reacting || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      reacting = true;
      happyVideo.currentTime = 0;
      void happyVideo.play().catch(finish);
    };
    return () => {
      disposed = true;
      stopIdle();
      stopHappy();
      window.clearTimeout(loadingTimeout);
      playReaction.current = null;
      happyVideo.removeEventListener('ended', finish);
      happyVideo.removeEventListener('error', finish);
      idleVideo.removeEventListener('error', failed);
      idleVideo.pause();
      happyVideo.pause();
    };
  }, [reduced]);

  useEffect(() => {
    if (!reaction || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Keep a tactile response even when video playback has been blocked.
    artwork.current?.animate?.([{ scale: '1 1' }, { scale: '1.1 .82' }, { scale: '.94 1.1' }, { scale: '1 1' }], { duration: 340 });
    playReaction.current?.();
  }, [reaction]);

  const selected = manual?.id ?? action;
  const staticOnly = reduced && !manual;
  useEffect(() => {
    setLoaded(undefined);
    const id = selected;
    if (!id || staticOnly) return;
    let active = true;
    let url = '';
    const fail = () => {
      if (!active) return;
      active = false;
      forgetClip(id);
      if (manual) current.current('error');
    };
    const timeout = window.setTimeout(fail, 20000);
    void loadClip(id).then(blob => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      const img = new Image();
      img.onerror = fail;
      img.onload = () => {
        clearTimeout(timeout);
        if (active) setLoaded({ id, url, request: manual });
      };
      img.src = url;
    }).catch(fail);
    return () => {
      active = false;
      clearTimeout(timeout);
      if (url) URL.revokeObjectURL(url);
    };
  }, [selected, manual, staticOnly]);

  const shown = loaded && loaded.request === manual && loaded.id === (manual?.id ?? action) ? loaded : null;
  const clip = shown ? shown.id : reduced ? 'poster' : mode;
  return (
    <span ref={artwork} aria-hidden="true" data-pet-clip={clip} style={{ rotate: (reduced ? 0 : tilt)+'deg', transition: 'rotate 180ms ease-out' }}
      className="pointer-events-none absolute left-1/2 top-[44%] aspect-square w-[300%] -translate-x-1/2 -translate-y-1/2">
      <video ref={idle} src={assets + '/idle.webm'} preload="none" loop muted playsInline
        className="pointer-events-none absolute h-px w-px opacity-0" aria-hidden="true" />
      <video ref={happy} src={assets + '/happy.webm'} preload="none" muted playsInline
        className="pointer-events-none absolute h-px w-px opacity-0" aria-hidden="true" />
      {shown ? <img key={shown.url} src={shown.url} alt="" className="absolute inset-0 size-full object-contain"
        onLoad={() => { if (manual) onStatus('playing'); }}
        onError={() => { forgetClip(shown.id); if (manual) onStatus('error'); }} /> :
        clip !== 'video' && <span className="absolute inset-0 bg-contain bg-center bg-no-repeat"
          style={{ backgroundImage: 'url(' + assets + (clip === 'poster' ? '/poster.png)' : '/idle.webp)') }} />}
      <canvas ref={canvas} width={frameSize} height={frameSize} aria-hidden="true"
        className={'absolute inset-0 h-full w-full object-contain' + (clip === 'video' ? '' : ' hidden')} />
    </span>
  );
}
