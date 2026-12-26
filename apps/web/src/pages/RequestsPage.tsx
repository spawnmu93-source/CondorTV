import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import type { MediaType, RequestStatus } from '@condortv/shared';
import {
  CheckCircle2,
  Film,
  MessageSquarePlus,
  Search,
  Star,
  ThumbsUp,
  Trash2,
  Tv,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { requestsApi } from '../api/endpoints';
import { Navbar } from '../components/Navbar';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { useAuthStore } from '../stores/authStore';

const STATUS_BADGE: Record<RequestStatus, { label: string; className: string }> = {
  PENDING: {
    label: 'Pendiente',
    className: 'bg-brand-arena/15 text-brand-arena-light border-brand-arena/40',
  },
  APPROVED: {
    label: 'Aprobado',
    className: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  AVAILABLE: {
    label: 'Disponible',
    className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  REJECTED: {
    label: 'Rechazado',
    className: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
};

export function RequestsPage() {
  const queryClient = useQueryClient();
  const { user, activeProfile } = useAuthStore();

  const [queryText, setQueryText] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [searchType, setSearchType] = useState<MediaType | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<RequestStatus | 'ALL'>('ALL');
  const [actionError, setActionError] = useState<string | null>(null);

  const searchMutation = useQuery({
    queryKey: ['requests', 'tmdb-search', submittedQuery, searchType],
    queryFn: () =>
      requestsApi.searchTmdb(submittedQuery, searchType === 'ALL' ? undefined : searchType),
    enabled: submittedQuery.trim().length > 0,
  });

  const requestsQuery = useQuery({
    queryKey: ['requests', 'list', activeProfile?.id],
    queryFn: requestsApi.list,
    enabled: Boolean(activeProfile?.id),
  });

  const createMutation = useMutation({
    mutationFn: (vars: { tmdbId: number; mediaType: MediaType }) => requestsApi.create(vars),
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : 'No se pudo enviar el pedido');
    },
  });

  const voteMutation = useMutation({
    mutationFn: (requestId: string) => requestsApi.toggleVote(requestId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (requestId: string) => requestsApi.remove(requestId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
  });

  const filteredRequests = (requestsQuery.data?.requests ?? []).filter((r) =>
    statusFilter === 'ALL' ? true : r.status === statusFilter,
  );

  return (
    <div className="min-h-screen bg-brand-negro text-brand-blanco">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-negro-card border border-brand-arena/40 flex items-center justify-center">
            <MessageSquarePlus className="w-5 h-5 text-brand-arena" />
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-brand-arena">
              Catálogo Comunitario
            </p>
            <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold">
              Pedir Películas y Series
            </h1>
          </div>
        </div>

        {/* TMDB Live Search */}
        <section className="p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/50 space-y-5">
          <div>
            <h2 className="font-[var(--font-display)] text-lg font-semibold">
              Buscar en TMDB
            </h2>
            <p className="text-xs text-brand-gris-light mt-1">
              Si ya está en CondorTV te llevamos directo a verla; si falta, podés pedirla o votar
              un pedido existente.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSubmittedQuery(queryText.trim());
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-brand-gris-light absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Ej: Dune, Severance, Interstellar..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-sm text-brand-blanco focus:outline-none focus:border-brand-arena"
              />
            </div>

            <select
              value={searchType}
              onChange={(e) => setSearchType(e.target.value as MediaType | 'ALL')}
              className="px-3.5 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-xs font-mono text-brand-blanco focus:outline-none focus:border-brand-arena"
            >
              <option value="ALL">Pelis y Series</option>
              <option value="MOVIE">Solo Películas</option>
              <option value="SERIES">Solo Series</option>
            </select>

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-sm cursor-pointer hover:brightness-110"
            >
              Buscar en TMDB
            </button>
          </form>

          {actionError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-xs text-rose-300">
              {actionError}
            </div>
          )}

          {submittedQuery && (
            <div className="space-y-3">
              {searchMutation.isFetching ? (
                <div className="py-6 text-center font-mono text-xs text-brand-arena animate-pulse">
                  Consultando TMDB...
                </div>
              ) : searchMutation.data && searchMutation.data.results.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {searchMutation.data.results.map((item) => (
                    <div
                      key={`${item.mediaType}-${item.tmdbId}`}
                      className="p-3.5 rounded-2xl bg-brand-negro-surface border border-brand-azul/50 flex gap-3.5"
                    >
                      <div className="w-20 aspect-[2/3] rounded-xl overflow-hidden bg-brand-negro shrink-0 border border-brand-azul/50">
                        {item.posterUrl ? (
                          <img
                            src={item.posterUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-brand-arena/60">
                            {item.mediaType === 'MOVIE' ? (
                              <Film className="w-6 h-6" />
                            ) : (
                              <Tv className="w-6 h-6" />
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 text-[10px] font-mono text-brand-arena">
                            <span>{item.mediaType === 'MOVIE' ? 'PELÍCULA' : 'SERIE'}</span>
                            {item.releaseYear && <span>· {item.releaseYear}</span>}
                            {item.tmdbRating !== null && item.tmdbRating > 0 && (
                              <span className="inline-flex items-center gap-0.5">
                                · <Star className="w-3 h-3 fill-brand-arena text-brand-arena" />{' '}
                                {item.tmdbRating.toFixed(1)}
                              </span>
                            )}
                          </div>
                          <h3 className="font-semibold text-sm text-brand-blanco line-clamp-1 mt-0.5">
                            {item.title}
                          </h3>
                          <p className="text-xs text-brand-gris-light line-clamp-2 mt-1">
                            {item.overview || 'Sin descripción.'}
                          </p>
                        </div>

                        <div>
                          {item.inLibraryTitleId ? (
                            <Link
                              to={`/title/${item.inLibraryTitleId}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Ya está en CondorTV
                            </Link>
                          ) : item.existingRequestId ? (
                            <button
                              type="button"
                              onClick={() => voteMutation.mutate(item.existingRequestId!)}
                              className="px-3 py-1.5 rounded-lg bg-brand-azul/60 border border-brand-arena/40 text-xs font-medium text-brand-arena-light inline-flex items-center gap-1.5 cursor-pointer hover:bg-brand-azul"
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                              Ya pedido · Apoyar
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={createMutation.isPending}
                              onClick={() =>
                                createMutation.mutate({
                                  tmdbId: item.tmdbId,
                                  mediaType: item.mediaType,
                                })
                              }
                              className="px-3.5 py-1.5 rounded-lg bg-brand-arena text-brand-negro font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110 disabled:opacity-50"
                            >
                              <MessageSquarePlus className="w-3.5 h-3.5" />
                              Pedir título
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-brand-gris-light py-4 text-center">
                  No se encontraron resultados en TMDB para "{submittedQuery}".
                </p>
              )}
            </div>
          )}
        </section>

        {/* Friends Requests Feed */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-[var(--font-display)] text-xl font-bold">
              Pedidos de Amigos ({filteredRequests.length})
            </h2>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'ALL', label: 'Todos' },
                  { key: 'PENDING', label: 'Pendientes' },
                  { key: 'APPROVED', label: 'Aprobados' },
                  { key: 'AVAILABLE', label: 'Disponibles' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer transition ${
                    statusFilter === tab.key
                      ? 'bg-brand-arena text-brand-negro border-brand-arena font-semibold'
                      : 'bg-brand-negro-card text-brand-gris-light border-brand-azul/50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredRequests.map((req) => {
              const badge = STATUS_BADGE[req.status];
              const canDelete =
                user?.role === 'ADMIN' ||
                (req.requestedByProfileId === activeProfile?.id && req.status === 'PENDING');

              return (
                <div
                  key={req.id}
                  className="p-4 rounded-2xl bg-brand-negro-card border border-brand-azul/50 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between"
                >
                  <div className="flex gap-4 items-start min-w-0">
                    <div className="w-16 aspect-[2/3] rounded-xl overflow-hidden bg-brand-negro-surface border border-brand-azul/50 shrink-0">
                      {req.posterUrl ? (
                        <img
                          src={req.posterUrl}
                          alt={req.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-brand-arena/60">
                          <Film className="w-5 h-5" />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-mono text-brand-arena">
                          {req.mediaType === 'MOVIE' ? 'PELÍCULA' : 'SERIE'}
                          {req.releaseYear ? ` · ${req.releaseYear}` : ''}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-mono border ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <h3 className="font-[var(--font-display)] font-semibold text-base text-brand-blanco">
                        {req.title}
                      </h3>

                      <div className="flex items-center gap-2 text-xs text-brand-gris-light">
                        <ProfileAvatar avatarKey={req.requestedByAvatarKey} size="sm" />
                        <span>Pedido por {req.requestedByName}</span>
                      </div>

                      {req.adminNote && (
                        <p className="text-xs font-mono text-brand-arena-light bg-brand-negro-surface px-2.5 py-1 rounded-lg inline-block">
                          Nota Admin: {req.adminNote}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                    {req.libraryTitleId && (
                      <Link
                        to={`/title/${req.libraryTitleId}`}
                        className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                      >
                        Ver ahora
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => voteMutation.mutate(req.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-mono border inline-flex items-center gap-1.5 cursor-pointer transition ${
                        req.hasVoted
                          ? 'bg-brand-arena text-brand-negro border-brand-arena font-bold'
                          : 'bg-brand-negro-surface text-brand-blanco border-brand-azul/60 hover:border-brand-arena'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      {req.votesCount}
                    </button>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(req.id)}
                        className="p-2 rounded-xl text-brand-gris-light hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                        title="Eliminar pedido"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredRequests.length === 0 && (
              <div className="p-8 rounded-2xl bg-brand-negro-card/50 border border-brand-azul/30 text-center text-xs text-brand-gris-light">
                No hay pedidos en esta categoría todavía.
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
