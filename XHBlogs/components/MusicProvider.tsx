"use client";

import { createContext, useContext, useState, useRef, useEffect, ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { siteConfig } from '../siteConfig';

// 【增强版 LRC 歌词解析】
function parseLrc(lrcText: string) {
  if (typeof lrcText !== 'string' || !lrcText || lrcText.length > 30000) return [];

  const lines = lrcText.split(/\r?\n/);
  const result = [];

  for (const line of lines) {
    const matches = [...line.matchAll(/\[(\d{2,}):(\d{2})(?:\.(\d{2,3}))?\]/g)];
    if (matches.length > 0) {
      const text = line.replace(/\[\d{2,}:\d{2}(?:\.\d{2,3})?\]/g, '').trim();

      // 剔除控制字符
      const cleanText = text.replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, "");

      if (cleanText) {
        for (const match of matches) {
          const min = parseInt(match[1]);
          const sec = parseInt(match[2]);
          const ms = match[3] ? parseInt(match[3]) : 0;
          const divisor = match[3] && match[3].length === 3 ? 1000 : 100;
          const time = min * 60 + sec + ms / divisor;
          result.push({ time, text: cleanText });
        }
      }
    }
  }
  return result.sort((a, b) => a.time - b.time);
}

type TrackResponse = {
  id?: string;
  name?: string;
  artist?: string;
  author?: string;
  cover?: string;
  pic?: string;
  url?: string;
  error?: string;
  lrc?: string;
};

type Track = {
  id: string;
  title: string;
  artist: string;
  cover: string;
  src: string;
  lyrics: ReturnType<typeof parseLrc>;
};

export function lyricIndex(lines: Track['lyrics'], time: number) {
  let low = 0, high = lines.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (lines[mid].time <= time) low = mid + 1;
    else high = mid;
  }
  return lines.length ? Math.max(0, low - 1) : -1;
}

type PlayMode = 'loop' | 'single' | 'random';

interface MusicContextType {
  playlist: Track[];
  currentIndex: number;
  currentSong: Track | undefined;
  isPlaying: boolean;
  progress: number;
  currentTime: number;
  duration: number;
  currentLyric: string;
  activeLyricIndex: number;
  isLoading: boolean;
  volumeSupported: boolean;
  volume: number;
  isMuted: boolean;
  playMode: PlayMode;

  togglePlay: () => void;
  nextSong: () => void;
  prevSong: () => void;
  handleSeek: (e: React.ChangeEvent<HTMLInputElement>) => void;
  playSong: (index: number) => void;
  setVolume: (value: number) => void;
  toggleMute: () => void;
  togglePlayMode: () => void;
}

const MusicContext = createContext<MusicContextType | null>(null);

// Share an in-flight request across hydration retries, never audio elements.
let request: Promise<TrackResponse[]> | undefined;
function tracks() {
  if (!request) {
    request = fetch('/api/music?ids=' + siteConfig.cloudMusicIds.join(','))
      .then(async res => {
        if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) throw Error();
        const items = await res.json();
        if (!Array.isArray(items)) throw Error();
        return items;
      }).finally(() => { request = undefined; });
  }
  return request;
}

export function MusicProvider({ children }: { children: ReactNode }) {
  const [playlist, setPlaylist] = useState<Track[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState("正在连接高可用神经云端...");
  const currentSong = playlist[currentIndex];
  const lines = currentSong?.lyrics ?? [];
  const activeLyricIndex = lyricIndex(lines, currentTime);
  const currentLyric = currentSong ? lines[activeLyricIndex]?.text || "♪ 纯享音乐 ♪" : loadingMessage;
  const [isLoading, setIsLoading] = useState(siteConfig.cloudMusicIds.length > 0);

  // 🌟 2. 新增音量和播放模式状态
  const [volume, setVolumeState] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playMode, setPlayMode] = useState<PlayMode>('loop');

  const audioRef = useRef<HTMLAudioElement>(null);

  const path = usePathname();
  const [requested, requestNow] = useState(false);
  const [volumeSupported, supportVolume] = useState(true);
  const attempt = useRef(0);
  const wanted = useRef(false);
  const cursor = useRef(0);
  const [failure, setFailure] = useState('');

  useEffect(() => {
    if (requested) return;
    const start = () => requestNow(true);
    if (path === '/music') { start(); return; }
    let idle = 0;
    const timer = window.setTimeout(() => {
      if (window.requestIdleCallback) idle = window.requestIdleCallback(start, { timeout: 1300 });
      else start();
    }, 600);
    document.addEventListener('blog:music', start);
    return () => {
      clearTimeout(timer);
      if (idle) window.cancelIdleCallback(idle);
      document.removeEventListener('blog:music', start);
    };
  }, [path, requested]);

  useEffect(() => {
    if (!requested) return;
    let isMounted = true;
    const fetchMusicData = async () => {
      try {
        const rawResults = await tracks();
        const mergedPlaylist = rawResults
          .filter((song): song is TrackResponse & { url: string } =>
            !!song && typeof song.url === 'string' && !!song.url && !song.error)
          .map(song => ({
            id: song.id || song.url,
            title: song.name || '未知歌曲',
            artist: song.artist || song.author || '未知歌手',
            cover: song.cover || song.pic || '/images/briefing-default.svg',
            src: song.url,
            lyrics: song.lrc ? parseLrc(song.lrc) : []
          }));

        if (isMounted) {
          if (mergedPlaylist.length > 0) setPlaylist(mergedPlaylist);
          else setLoadingMessage("云端链路受阻");
          setIsLoading(false);
        }
      } catch (error) {
        if (isMounted) { setLoadingMessage("网络初始化失败"); setIsLoading(false); }
      }
    };

    if (siteConfig.cloudMusicIds?.length > 0) fetchMusicData();
    else setIsLoading(false);

    return () => { isMounted = false; };
  }, [requested]);

  useEffect(() => {
    const audio = audioRef.current!;
    // iPhone 可回读写入的数值，但系统混音器仍可能忽略它。
    // 保留原生音频通道，避免跨域音源进入 Web Audio 后静音或影响锁屏续播。
    const locked = /iPhone|iPod/i.test(navigator.userAgent)
      || (window.CSS?.supports?.('selector(:volume-locked)') && audio.matches(':volume-locked'));
    if (locked) {
      supportVolume(false);
      return;
    }
    const original = audio.volume;
    try {
      audio.volume = 0.75;
      const supported = Math.abs(audio.volume - 0.75) < 0.01;
      audio.volume = original;
      supportVolume(supported);
    } catch { supportVolume(false); }
  }, []);

  const previousTime = useRef(0);
  // Switch in the media callback. A background tab may defer
  // React effects, and creating a new audio element loses playback permission.
  function select(index: number, play: boolean, list = playlist, restart = true) {
    const audio = audioRef.current;
    const song = list[index];
    if (!audio || !song) return;
    const id = ++attempt.current;
    previousTime.current = 0;
    wanted.current = play;
    cursor.current = index;
    setCurrentIndex(index);
    setFailure('');
    if (audio.getAttribute('src') !== song.src) {
      audio.src = song.src;
      setCurrentTime(0); setDuration(0); setProgress(0);
    } else if (restart || audio.ended) audio.currentTime = 0;
    if (!play) { audio.pause(); setIsPlaying(false); return; }
    if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({ title:song.title, artist:song.artist });
    }
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
    audio.play().catch(error => {
      if (id !== attempt.current || audio.error) return;
      wanted.current = false;
      setIsPlaying(false);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
      setFailure('播放中断，请点击继续');
      console.warn('播放未能开始', error.name);
    });
  }
  function pause() {
    ++attempt.current;
    wanted.current = false;
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    audioRef.current?.pause();
    setIsPlaying(false);
  }
  const togglePlay = () => wanted.current ? pause() : select(cursor.current,true,playlist,false);
  function step(delta:number) {
    const n = playlist.length;
    if (!n) return;
    const offset = playMode === 'random' && n>1 ? 1+Math.floor(Math.random()*(n-1)) : delta;
    select((cursor.current+offset+n)%n, wanted.current);
  }
  const nextSong = () => step(1);
  const prevSong = () => step(-1);
  const playSong = (index:number) => select(index,true);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const session = navigator.mediaSession;
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => select(cursor.current,true,playlist,false)],
      ['pause', pause], ['previoustrack', prevSong], ['nexttrack', nextSong],
      ['seekto', ({seekTime}) => {
        previousTime.current = 0;
        if (audioRef.current && seekTime !== undefined) audioRef.current.currentTime = seekTime;
      }]
    ];
    for (const [name,fn] of handlers) {
      try { session.setActionHandler(name,fn); } catch { /* Optional action */ }
    }
    return () => {
      for (const [name] of handlers) {
        try { session.setActionHandler(name,null); } catch {}
      }
    };
  }, [playlist,playMode]);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      const { currentTime, duration } = audioRef.current;
      // Native loop prevents an ended→paused transition that can revoke the
      // Android foreground media session. A natural wrap starts the next item.
      // All explicit seeks and source changes reset previousTime first.
      const wrapped = duration > 0 && previousTime.current > duration * .75 &&
        currentTime < duration * .25;
      previousTime.current = currentTime;
      if (wrapped && wanted.current && playMode !== 'single' && playlist.length > 1) {
        nextSong();
        return;
      }
      setCurrentTime(currentTime);
      setDuration(duration || 0);
      setProgress((currentTime / (duration || 1)) * 100);

    }
  };

  // 🌟 7. 处理歌曲结束
  const handleEnded = () => {
    if (!wanted.current) return;
    if (playMode === 'single') select(cursor.current,true);
    else nextSong();
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    previousTime.current = 0;
    const newProgress = Number(e.target.value);
    setProgress(newProgress);
    if (audioRef.current && audioRef.current.duration) {
      audioRef.current.currentTime = (newProgress / 100) * audioRef.current.duration;
    }
  };

  const setVolume = (val: number) => {
    const audio = audioRef.current;
    if (!audio || !volumeSupported) return;
    const level = Math.max(0, Math.min(1, val));
    try {
      // 平方曲线让小音量区域更容易微调。
      audio.volume = level ** 2;
      if (Math.abs(audio.volume - level ** 2) > 0.001) {
        supportVolume(false);
        return;
      }
      setVolumeState(level);
      audio.muted = level === 0;
      setIsMuted(audio.muted);
    } catch { supportVolume(false); }
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (volumeSupported && volume === 0) {
      setVolume(0.5);
      return;
    }
    // 直接在点击事件中切换，保留移动浏览器要求的用户手势。
    audio.muted = !audio.muted;
    setIsMuted(audio.muted);
  };

  const togglePlayMode = () => {
    setPlayMode(prev => {
      if (prev === 'loop') return 'single';
      if (prev === 'single') return 'random';
      return 'loop';
    });
  };

  // The CDN can return an HTML notice with HTTP 200. Let the visitor's
  // browser check the actual stream, independent of the deployment region.
  const skipUnavailable = () => {
    if (!audioRef.current?.error) return;
    const list = playlist.filter((_, index) => index !== cursor.current);
    setPlaylist(list);
    if (list.length) select(cursor.current % list.length,wanted.current,list);
    else { pause(); setFailure('暂无可播放的曲目'); }
  };
  return (
    <MusicContext.Provider value={{
        playlist, currentIndex, currentSong, isPlaying, progress, currentTime, duration, currentLyric, activeLyricIndex, isLoading,
        volumeSupported, volume, isMuted, playMode, // 暴露新状态
        togglePlay, nextSong, prevSong, handleSeek,
        playSong, setVolume, toggleMute, togglePlayMode // 暴露新方法
    }}>
      {children}
      {failure && <button type="button" className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-800 px-4 py-2 text-sm text-white"
        onClick={()=>{setFailure(''); if (currentSong) select(cursor.current,true,playlist,false);}}>{failure}</button>}
      <audio ref={audioRef} loop preload="none"
        onVolumeChange={e => setIsMuted(e.currentTarget.muted)}
        onPlaying={()=>{setIsPlaying(true);setFailure('');}}
        onPause={e=>{
          const a=e.currentTarget;
          if (a.paused && !a.ended && !a.error && a.readyState>0) {
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
            wanted.current=false;
            setIsPlaying(false);
          }
        }}
        onError={skipUnavailable} onTimeUpdate={handleTimeUpdate}
        onEnded={handleEnded} onLoadedMetadata={handleTimeUpdate} />
    </MusicContext.Provider>
  );
}

export const useMusic = () => {
  const context = useContext(MusicContext);
  if (!context) throw new Error("useMusic must be used within MusicProvider");
  return context;
};
