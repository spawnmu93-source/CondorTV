import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import type { ContinueWatchingItemDto } from '@condortv/shared';
import { Play, X } from 'lucide-react';
import { memoryApi, resolveMediaImageUrl } from '../api/endpoints';

interface ContinueWatchingCarouselProps {
  items: ContinueWatchingItemDto[];
}

function formatRemaining(posSec: number, durSec: number): string {
  if (durSec <= 0) return '';
  const leftMin = Math.max(1, Math.round((durSec - posSec) / 60));
  return `Restan ${leftMin}m`;
}

export function ContinueWatchingCarousel({ items }: ContinueWatchingCarouselProps) {
  const queryClient = useQueryClient();

  const removeMutation = useMutation({
    mutationFn: (titleId: string) => memoryApi.clearProgress(titleId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
  });

  if (items.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="font-[var(--font-display)] text-lg sm:text-xl font-bold text-brand-blanco flex items-center gap-2.5">
        <span className="w-1.5 h-5 rounded-full bg-brand-arena inline-block" />
        Seguir viendo
      </h2>

      <div className="flex gap-4 overflow-x-auto pb-3 scroll-smooth [scrollbar-width:thin]">
        {items.map((item) => {
          const thumbSrc =
            resolveMediaImageUrl(item.episode?.stillUrl) ??
            resolveMediaImageUrl(item.title.backdropUrl) ??
            resolveMediaImageUrl(item.title.posterUrl);

          return (
            <div
              key={`${item.title.id}-${item.mediaFileId}`}
              className="group relative shrink-0 w-64 sm:w-72"
            >
              <Link to={`/watch/${item.mediaFileId}`} className="block focus:outline-none">
                <div className="relative aspect-video rounded-2xl overflow-hidden bg-brand-negro-card border border-brand-azul/60 group-hover:border-brand-arena transition shadow-lg">
                  {thumbSrc ? (
                    <img
                      src={thumbSrc}
                      alt={item.title.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-85"
                    />
                  ) : (
                    <div className="w-full h-full bg-brand-negro-surface" />
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

                  <div className="absolute inset-0 flex items-center justify-center opacity-85 group-hover:opacity-100 transition">
                    <div className="w-11 h-11 rounded-full bg-brand-arena/90 text-brand-negro flex items-center justify-center shadow-xl group-hover:scale-110 transition">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </div>
                  </div>

                  {item.isNextEpisode && item.episode && (
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-brand-arena text-brand-negro text-[10px] font-mono font-bold">
                      SIGUIENTE · S{String(item.episode.seasonNumber).padStart(2, '0')}E
                      {String(item.episode.episodeNumber).padStart(2, '0')}
                    </span>
                  )}

                  {/* Progress bar */}
                  <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                    <div
                      className="h-full bg-brand-arena"
                      style={{ width: `${item.progressPercent}%` }}
                    />
                  </div>
                </div>

                <div className="mt-2 px-0.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium text-brand-blanco group-hover:text-brand-arena truncate">
                      {item.title.title}
                    </h3>
                    <p className="text-xs font-mono text-brand-gris-light truncate">
                      {item.episode
                        ? `S${String(item.episode.seasonNumber).padStart(2, '0')}E${String(item.episode.episodeNumber).padStart(2, '0')} · ${item.episode.name}`
                        : formatRemaining(item.positionSec, item.durationSec)}
                    </p>
                  </div>
                </div>
              </Link>

              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  removeMutation.mutate(item.title.id);
                }}
                title="Quitar de Seguir viendo"
                className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/70 text-brand-gris-light hover:text-brand-blanco opacity-0 group-hover:opacity-100 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
