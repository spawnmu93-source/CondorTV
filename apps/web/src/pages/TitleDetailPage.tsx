import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import type { MediaFileInfoDto } from '@condortv/shared';
import {
  ArrowLeft,
  Clock,
  Film,
  Play,
  RefreshCw,
  Star,
  Tv,
  Wrench,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { adminApi, catalogApi, resolveMediaImageUrl } from '../api/endpoints';
import { Navbar } from '../components/Navbar';
import { useAuthStore } from '../stores/authStore';

function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function formatDuration(sec: number | null, fallbackMin: number | null): string {
  const totalMin = sec ? Math.round(sec / 60) : fallbackMin;
  if (!totalMin) return '—';
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function TechnicalBadges({ file }: { file: MediaFileInfoDto }) {
  const resLabel = file.height ? `${file.height}p` : null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
      {resLabel && (
        <span className="px-2 py-0.5 rounded-md bg-brand-negro-surface border border-brand-azul/60 text-brand-blanco">
          {resLabel}
        </span>
      )}
      {file.videoCodec && (
        <span className="px-2 py-0.5 rounded-md bg-brand-negro-surface border border-brand-azul/60 text-brand-gris-light uppercase">
          {file.videoCodec}
        </span>
      )}
      {file.audioCodec && (
        <span className="px-2 py-0.5 rounded-md bg-brand-negro-surface border border-brand-azul/60 text-brand-gris-light uppercase">
          {file.audioCodec} · LAT
        </span>
      )}
      <span className="px-2 py-0.5 rounded-md bg-brand-negro-surface border border-brand-azul/60 text-brand-gris-light">
        {formatBytes(file.sizeBytes)}
      </span>
      {file.faststartOk === true && (
        <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
          Direct Play OK
        </span>
      )}
      {file.faststartOk === false && (
        <span
          title="El átomo moov está al final del MP4; puede tardar un poco más al iniciar"
          className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-300"
        >
          Sin Faststart
        </span>
      )}
    </div>
  );
}

export function TitleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const detailQuery = useQuery({
    queryKey: ['catalog', 'title', id],
    queryFn: () => catalogApi.detail(id!),
    enabled: Boolean(id),
  });

  const [selectedSeason, setSelectedSeason] = useState<number | null>(null);
  const [rematchOpen, setRematchOpen] = useState(false);
  const [newTmdbId, setNewTmdbId] = useState('');
  const [rematchError, setRematchError] = useState<string | null>(null);

  const rematchMutation = useMutation({
    mutationFn: (tmdbId: number) => adminApi.rematchTitle(id!, tmdbId),
    onSuccess: (res) => {
      queryClient.setQueryData(['catalog', 'title', id], res);
      queryClient.invalidateQueries({ queryKey: ['catalog', 'home'] });
      setRematchOpen(false);
      setNewTmdbId('');
      setRematchError(null);
    },
    onError: (err) => {
      setRematchError(err instanceof ApiError ? err.message : 'No se pudo actualizar con TMDB');
    },
  });

  const title = detailQuery.data?.title;

  const seasons = useMemo(() => {
    if (!title || title.episodes.length === 0) return [];
    return Array.from(new Set(title.episodes.map((e) => e.seasonNumber))).sort((a, b) => a - b);
  }, [title]);

  const activeSeason = selectedSeason ?? seasons[0] ?? 1;
  const seasonEpisodes = useMemo(() => {
    if (!title) return [];
    return title.episodes.filter((e) => e.seasonNumber === activeSeason);
  }, [title, activeSeason]);

  if (detailQuery.isPending) {
    return (
      <div className="min-h-screen bg-brand-negro text-brand-blanco">
        <Navbar />
        <div className="max-w-6xl mx-auto px-6 py-20 text-center font-mono text-sm text-brand-arena animate-pulse">
          Cargando ficha...
        </div>
      </div>
    );
  }

  if (detailQuery.isError || !title) {
    return (
      <div className="min-h-screen bg-brand-negro text-brand-blanco">
        <Navbar />
        <div className="max-w-3xl mx-auto px-6 py-20 text-center space-y-4">
          <p className="text-brand-gris-light">No se encontró este título.</p>
          <Link to="/" className="text-brand-arena hover:underline text-sm">
            Volver al catálogo
          </Link>
        </div>
      </div>
    );
  }

  const backdropSrc = resolveMediaImageUrl(title.backdropUrl);
  const posterSrc = resolveMediaImageUrl(title.posterUrl);

  return (
    <div className="min-h-screen bg-brand-negro text-brand-blanco">
      <Navbar />

      {/* Backdrop Hero */}
      <div className="relative">
        {backdropSrc && (
          <div className="absolute inset-0 h-[440px] overflow-hidden">
            <img
              src={backdropSrc}
              alt={title.title}
              className="w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-brand-negro via-brand-negro/80 to-brand-negro/40" />
            <div className="absolute inset-0 bg-gradient-to-r from-brand-negro via-brand-negro/70 to-transparent" />
          </div>
        )}

        <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-16 space-y-10">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-mono text-brand-gris-light hover:text-brand-arena transition"
          >
            <ArrowLeft className="w-4 h-4" />
            VOLVER AL CATÁLOGO
          </Link>

          <div className="flex flex-col md:flex-row gap-8 items-start">
            {/* Poster */}
            <div className="w-44 sm:w-56 shrink-0 aspect-[2/3] rounded-2xl overflow-hidden bg-brand-negro-card border border-brand-arena/30 shadow-2xl">
              {posterSrc ? (
                <img src={posterSrc} alt={title.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-brand-negro-surface">
                  {title.type === 'MOVIE' ? (
                    <Film className="w-12 h-12 text-brand-arena/60" />
                  ) : (
                    <Tv className="w-12 h-12 text-brand-arena/60" />
                  )}
                </div>
              )}
            </div>

            {/* Info */}
            <div className="flex-1 space-y-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="px-2.5 py-0.5 rounded-full bg-brand-arena/15 border border-brand-arena/40 text-brand-arena-light">
                    {title.type === 'MOVIE' ? 'PELÍCULA' : 'SERIE'}
                  </span>
                  {title.releaseYear && (
                    <span className="text-brand-gris-light">{title.releaseYear}</span>
                  )}
                  <span className="text-brand-gris">·</span>
                  <span className="inline-flex items-center gap-1 text-brand-gris-light">
                    <Clock className="w-3.5 h-3.5 text-brand-arena" />
                    {formatDuration(title.mediaFile?.durationSec ?? null, title.runtimeMin)}
                  </span>
                  {title.tmdbRating !== null && title.tmdbRating > 0 && (
                    <>
                      <span className="text-brand-gris">·</span>
                      <span className="inline-flex items-center gap-1 text-brand-arena-light">
                        <Star className="w-3.5 h-3.5 fill-brand-arena text-brand-arena" />
                        {title.tmdbRating.toFixed(1)} TMDB
                      </span>
                    </>
                  )}
                </div>

                <h1 className="font-[var(--font-display)] text-3xl sm:text-5xl font-bold tracking-tight">
                  {title.title}
                </h1>

                {title.originalTitle && title.originalTitle !== title.title && (
                  <p className="text-xs font-mono text-brand-gris-light">
                    Título original: {title.originalTitle}
                  </p>
                )}
              </div>

              {title.genres.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {title.genres.map((g) => (
                    <span
                      key={g}
                      className="px-3 py-1 rounded-lg bg-brand-azul/40 border border-brand-azul/70 text-xs text-brand-blanco"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              )}

              <p className="text-sm sm:text-base text-brand-gris-light leading-relaxed max-w-3xl">
                {title.overview || 'Sin sinopsis disponible en TMDB para este título.'}
              </p>

              {title.mediaFile && <TechnicalBadges file={title.mediaFile} />}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled
                  title="El reproductor Direct Play y guardado de progreso se habilitan en la Fase 3"
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-sm inline-flex items-center gap-2 opacity-80 cursor-not-allowed"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Reproducir (Fase 3)
                </button>

                {user?.role === 'ADMIN' && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewTmdbId(String(title.tmdbId));
                      setRematchOpen((v) => !v);
                    }}
                    className="px-4 py-3 rounded-xl bg-brand-negro-card border border-brand-azul/60 hover:border-brand-arena/60 text-xs font-mono text-brand-gris-light hover:text-brand-blanco inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5 text-brand-arena" />
                    TMDB #{title.tmdbId} · Corregir match
                  </button>
                )}
              </div>

              {rematchOpen && user?.role === 'ADMIN' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const parsed = Number(newTmdbId);
                    if (Number.isInteger(parsed) && parsed > 0) {
                      rematchMutation.mutate(parsed);
                    }
                  }}
                  className="p-4 rounded-xl bg-brand-negro-card border border-brand-arena/40 flex flex-wrap items-center gap-3 max-w-md"
                >
                  <input
                    type="number"
                    min={1}
                    required
                    value={newTmdbId}
                    onChange={(e) => setNewTmdbId(e.target.value)}
                    placeholder="Nuevo TMDB ID"
                    className="flex-1 px-3 py-2 rounded-lg bg-brand-negro-surface border border-brand-azul/60 text-xs font-mono text-brand-blanco focus:outline-none focus:border-brand-arena"
                  />
                  <button
                    type="submit"
                    disabled={rematchMutation.isPending}
                    className="px-4 py-2 rounded-lg bg-brand-arena text-brand-negro font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${rematchMutation.isPending ? 'animate-spin' : ''}`} />
                    Actualizar
                  </button>
                  {rematchError && (
                    <p className="w-full text-xs text-rose-300">{rematchError}</p>
                  )}
                </form>
              )}
            </div>
          </div>

          {/* Series Episodes */}
          {title.type === 'SERIES' && (
            <section className="space-y-5 pt-4 border-t border-brand-azul/40">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="font-[var(--font-display)] text-xl font-bold">Episodios</h2>
                <div className="flex flex-wrap gap-2">
                  {seasons.map((seasonNum) => (
                    <button
                      key={seasonNum}
                      type="button"
                      onClick={() => setSelectedSeason(seasonNum)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-mono border cursor-pointer transition ${
                        activeSeason === seasonNum
                          ? 'bg-brand-arena text-brand-negro border-brand-arena font-semibold'
                          : 'bg-brand-negro-card text-brand-gris-light border-brand-azul/60 hover:border-brand-arena/50'
                      }`}
                    >
                      Temporada {seasonNum}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {seasonEpisodes.map((ep) => {
                  const stillSrc = resolveMediaImageUrl(ep.stillUrl);
                  return (
                    <div
                      key={ep.id}
                      className="p-4 rounded-2xl bg-brand-negro-card border border-brand-azul/40 flex gap-4 items-start"
                    >
                      <div className="w-32 sm:w-40 aspect-video rounded-xl overflow-hidden bg-brand-negro-surface border border-brand-azul/50 shrink-0 relative">
                        {stillSrc ? (
                          <img src={stillSrc} alt={ep.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-brand-arena/60">
                            <Tv className="w-6 h-6" />
                          </div>
                        )}
                        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-brand-negro/85 text-[10px] font-mono text-brand-arena-light">
                          S{String(ep.seasonNumber).padStart(2, '0')}E
                          {String(ep.episodeNumber).padStart(2, '0')}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-semibold text-sm text-brand-blanco line-clamp-1">
                            {ep.episodeNumber}. {ep.name}
                          </h3>
                          <span className="text-[11px] font-mono text-brand-gris-light shrink-0">
                            {formatDuration(ep.mediaFile?.durationSec ?? null, ep.runtimeMin)}
                          </span>
                        </div>
                        <p className="text-xs text-brand-gris-light line-clamp-2 leading-relaxed">
                          {ep.overview || 'Sin sinopsis disponible.'}
                        </p>
                        {ep.mediaFile && <TechnicalBadges file={ep.mediaFile} />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
