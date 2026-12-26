import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { memoryApi, playbackApi, resolveMediaImageUrl } from '../api/endpoints';

function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const s = Math.floor(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function PlayerPage() {
  const { mediaFileId } = useParams<{ mediaFileId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const appliedResumeRef = useRef<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [nextDismissed, setNextDismissed] = useState(false);
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);

  const ticketQuery = useQuery({
    queryKey: ['playback', 'ticket', mediaFileId],
    queryFn: () => playbackApi.createTicket(mediaFileId!),
    enabled: Boolean(mediaFileId),
    staleTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const context = ticketQuery.data;
  const streamUrl = context ? resolveMediaImageUrl(context.streamPath) : null;

  // Reset UI flags when switching episodes
  useEffect(() => {
    setNextDismissed(false);
    setNextCountdown(null);
    setCurrentTime(0);
    setDuration(0);
  }, [mediaFileId]);

  const flushProgress = useCallback(
    (useBeacon = false) => {
      const video = videoRef.current;
      if (!video || !context) return;
      const pos = video.currentTime;
      const dur = video.duration || context.durationSec || 0;
      if (!Number.isFinite(pos) || pos < 1) return;

      if (useBeacon) {
        memoryApi.sendProgressBeacon({
          ticket: context.ticket,
          titleId: context.titleId,
          episodeId: context.episodeId,
          positionSec: pos,
          durationSec: dur,
        });
      } else {
        memoryApi
          .saveProgress({
            titleId: context.titleId,
            episodeId: context.episodeId,
            positionSec: pos,
            durationSec: dur,
          })
          .catch(() => {
            // Ignore transient network failures during periodic sync
          });
      }
    },
    [context],
  );

  // Heartbeat every 10s while playing
  useEffect(() => {
    if (!isPlaying || !context) return;
    const id = window.setInterval(() => {
      flushProgress(false);
    }, 10000);
    return () => window.clearInterval(id);
  }, [isPlaying, context, flushProgress]);

  // Save on pagehide / unmount
  useEffect(() => {
    const onPageHide = () => flushProgress(true);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      flushProgress(true);
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
    };
  }, [flushProgress, queryClient]);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setControlsVisible(false);
      }
    }, 3000);
  }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, []);

  const seekBy = useCallback((deltaSec: number) => {
    const video = videoRef.current;
    if (!video) return;
    const target = Math.max(0, Math.min(video.duration || Infinity, video.currentTime + deltaSec));
    video.currentTime = target;
    setCurrentTime(target);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePlay();
        revealControls();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-10);
        revealControls();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekBy(10);
        revealControls();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        if (videoRef.current) {
          videoRef.current.muted = !videoRef.current.muted;
          setIsMuted(videoRef.current.muted);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay, seekBy, toggleFullscreen, revealControls]);

  // Countdown for next episode on ended
  useEffect(() => {
    if (nextCountdown === null) return;
    if (nextCountdown <= 0 && context?.nextEpisode) {
      navigate(`/watch/${context.nextEpisode.mediaFileId}`, { replace: true });
      return;
    }
    const timer = window.setTimeout(() => {
      setNextCountdown((c) => (c !== null ? c - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [nextCountdown, context, navigate]);

  const showUpNextCard =
    Boolean(context?.nextEpisode) &&
    !nextDismissed &&
    duration > 30 &&
    duration - currentTime <= 25;

  if (ticketQuery.isPending) {
    return (
      <div className="min-h-screen bg-black text-brand-blanco flex items-center justify-center font-mono text-sm text-brand-arena animate-pulse">
        Preparando stream Direct Play...
      </div>
    );
  }

  if (ticketQuery.isError || !context || !streamUrl) {
    return (
      <div className="min-h-screen bg-brand-negro text-brand-blanco flex flex-col items-center justify-center gap-4 p-6">
        <p className="text-sm text-rose-300">No se pudo iniciar la reproducción de este archivo.</p>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="px-4 py-2 rounded-xl bg-brand-negro-card border border-brand-arena/50 text-sm cursor-pointer"
        >
          Volver
        </button>
      </div>
    );
  }

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={revealControls}
      className="relative w-full h-screen bg-black text-brand-blanco overflow-hidden select-none flex items-center justify-center"
    >
      <video
        ref={videoRef}
        src={streamUrl}
        autoPlay
        playsInline
        preload="auto"
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
        onLoadedMetadata={(e) => {
          const video = e.currentTarget;
          setDuration(video.duration || context.durationSec || 0);
          if (
            appliedResumeRef.current !== context.mediaFileId &&
            context.resumePositionSec >= 5 &&
            video.duration > context.resumePositionSec + 10
          ) {
            video.currentTime = context.resumePositionSec;
            setCurrentTime(context.resumePositionSec);
          }
          appliedResumeRef.current = context.mediaFileId;
        }}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onPlay={() => {
          setIsPlaying(true);
          revealControls();
        }}
        onPause={() => {
          setIsPlaying(false);
          setControlsVisible(true);
          flushProgress(false);
        }}
        onSeeked={() => flushProgress(false)}
        onEnded={() => {
          setIsPlaying(false);
          setControlsVisible(true);
          flushProgress(false);
          if (context.nextEpisode && !nextDismissed) {
            setNextCountdown(8);
          }
        }}
        className="w-full h-full object-contain"
      />

      {/* Top Overlay */}
      <div
        className={`absolute inset-x-0 top-0 p-5 bg-gradient-to-b from-black/85 via-black/40 to-transparent transition-opacity duration-300 flex items-center justify-between gap-4 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            flushProgress(false);
            navigate(`/title/${context.titleId}`);
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-brand-negro/75 border border-brand-azul/60 hover:border-brand-arena text-sm cursor-pointer backdrop-blur-sm"
        >
          <ArrowLeft className="w-4 h-4 text-brand-arena" />
          Volver
        </button>

        <div className="text-right min-w-0">
          <div className="font-[var(--font-display)] font-semibold text-sm sm:text-base truncate">
            {context.titleName}
          </div>
          {context.seasonNumber !== null && context.episodeNumber !== null && (
            <div className="text-xs font-mono text-brand-arena-light truncate">
              S{String(context.seasonNumber).padStart(2, '0')}E
              {String(context.episodeNumber).padStart(2, '0')}
              {context.episodeName ? ` · ${context.episodeName}` : ''}
            </div>
          )}
        </div>
      </div>

      {/* Next Episode Card */}
      {showUpNextCard && context.nextEpisode && (
        <div className="absolute right-6 bottom-28 z-30 w-80 p-4 rounded-2xl bg-brand-negro-card/95 border border-brand-arena/60 shadow-2xl backdrop-blur-md space-y-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-brand-arena">
            {nextCountdown !== null
              ? `Siguiente episodio en ${nextCountdown}s`
              : 'A continuación'}
          </div>
          <div>
            <div className="text-sm font-semibold text-brand-blanco line-clamp-1">
              S{String(context.nextEpisode.seasonNumber).padStart(2, '0')}E
              {String(context.nextEpisode.episodeNumber).padStart(2, '0')} ·{' '}
              {context.nextEpisode.name}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                navigate(`/watch/${context.nextEpisode!.mediaFileId}`, { replace: true })
              }
              className="flex-1 py-2 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Reproducir ahora
            </button>
            <button
              type="button"
              onClick={() => {
                setNextDismissed(true);
                setNextCountdown(null);
              }}
              className="px-3 py-2 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-xs text-brand-gris-light hover:text-brand-blanco cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Bottom Controls */}
      <div
        className={`absolute inset-x-0 bottom-0 p-5 pt-12 bg-gradient-to-t from-black/90 via-black/55 to-transparent transition-opacity duration-300 space-y-3 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Seek bar */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-brand-gris-light w-14 text-right">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.5}
            value={currentTime}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (videoRef.current) {
                videoRef.current.currentTime = val;
              }
              setCurrentTime(val);
            }}
            className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer accent-[#c29a68]"
            style={{
              background: `linear-gradient(to right, #c29a68 ${progressPercent}%, rgba(255,255,255,0.2) ${progressPercent}%)`,
            }}
          />
          <span className="text-xs font-mono text-brand-gris-light w-14">
            {formatTime(duration)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={togglePlay}
              className="w-10 h-10 rounded-xl bg-brand-arena text-brand-negro flex items-center justify-center hover:brightness-110 cursor-pointer"
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => seekBy(-10)}
              className="p-2 rounded-xl bg-brand-negro/70 border border-brand-azul/50 hover:border-brand-arena/60 text-brand-blanco cursor-pointer"
              title="Retroceder 10s (←)"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => seekBy(10)}
              className="p-2 rounded-xl bg-brand-negro/70 border border-brand-azul/50 hover:border-brand-arena/60 text-brand-blanco cursor-pointer"
              title="Adelantar 10s (→)"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 ml-1">
              <button
                type="button"
                onClick={() => {
                  if (videoRef.current) {
                    videoRef.current.muted = !videoRef.current.muted;
                    setIsMuted(videoRef.current.muted);
                  }
                }}
                className="p-2 text-brand-blanco hover:text-brand-arena cursor-pointer"
                title="Silenciar (M)"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setVolume(val);
                  if (videoRef.current) {
                    videoRef.current.volume = val;
                    videoRef.current.muted = val === 0;
                    setIsMuted(val === 0);
                  }
                }}
                className="hidden sm:block w-20 h-1 accent-[#c29a68] cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {context.nextEpisode && (
              <button
                type="button"
                onClick={() =>
                  navigate(`/watch/${context.nextEpisode!.mediaFileId}`, { replace: true })
                }
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-negro/70 border border-brand-azul/60 hover:border-brand-arena text-xs font-mono cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5 text-brand-arena" />
                Siguiente Ep.
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const speeds = [1, 1.25, 1.5, 2];
                const next = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length] ?? 1;
                setPlaybackRate(next);
                if (videoRef.current) videoRef.current.playbackRate = next;
              }}
              className="px-2.5 py-1.5 rounded-xl bg-brand-negro/70 border border-brand-azul/60 text-xs font-mono text-brand-blanco hover:border-brand-arena cursor-pointer"
              title="Velocidad de reproducción"
            >
              {playbackRate}x
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-2 rounded-xl bg-brand-negro/70 border border-brand-azul/60 hover:border-brand-arena text-brand-blanco cursor-pointer"
              title="Pantalla completa (F)"
            >
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
