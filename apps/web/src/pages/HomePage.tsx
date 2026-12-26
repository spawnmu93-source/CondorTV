import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import type { MediaType } from '@condortv/shared';
import { Film, HardDrive, Info, Search, Shield, Star, X } from 'lucide-react';
import { catalogApi, resolveMediaImageUrl } from '../api/endpoints';
import { ContinueWatchingCarousel } from '../components/ContinueWatchingCarousel';
import { MediaCarousel } from '../components/MediaCarousel';
import { Navbar } from '../components/Navbar';
import { TitleCard } from '../components/TitleCard';
import { useAuthStore } from '../stores/authStore';

export function HomePage() {
  const { user, activeProfile } = useAuthStore();
  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState<MediaType | 'ALL'>('ALL');

  const isFiltering = searchText.trim().length > 0 || typeFilter !== 'ALL';

  const homeQuery = useQuery({
    queryKey: ['catalog', 'home', activeProfile?.id],
    queryFn: catalogApi.home,
  });

  const searchQuery = useQuery({
    queryKey: ['catalog', 'search', typeFilter, searchText],
    queryFn: () =>
      catalogApi.titles({
        type: typeFilter === 'ALL' ? undefined : typeFilter,
        q: searchText.trim() || undefined,
      }),
    enabled: isFiltering,
  });

  const homeData = homeQuery.data;
  const featured = homeData?.featured;
  const featuredBackdrop = resolveMediaImageUrl(featured?.backdropUrl);

  return (
    <div className="min-h-screen bg-brand-negro text-brand-blanco">
      <Navbar />

      {/* Search & Filter Bar */}
      <div className="border-b border-brand-azul/30 bg-brand-negro/70 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {(
              [
                { key: 'ALL', label: 'Todo' },
                { key: 'MOVIE', label: 'Películas' },
                { key: 'SERIES', label: 'Series' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTypeFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                  typeFilter === tab.key
                    ? 'bg-brand-arena text-brand-negro border-brand-arena font-semibold'
                    : 'bg-brand-negro-card text-brand-gris-light border-brand-azul/50 hover:text-brand-blanco'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-72">
            <Search className="w-4 h-4 text-brand-gris-light absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Buscar título o año..."
              className="w-full pl-9 pr-8 py-1.5 rounded-xl bg-brand-negro-card border border-brand-azul/60 text-sm text-brand-blanco placeholder:text-brand-gris focus:outline-none focus:border-brand-arena"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-brand-gris-light hover:text-brand-blanco cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filtered Search Results */}
      {isFiltering ? (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="font-[var(--font-display)] text-xl font-bold">
              Resultados ({searchQuery.data?.items.length ?? 0})
            </h1>
          </div>

          {searchQuery.isPending ? (
            <div className="py-12 text-center font-mono text-sm text-brand-arena animate-pulse">
              Buscando en tu biblioteca...
            </div>
          ) : searchQuery.data && searchQuery.data.items.length > 0 ? (
            <div className="flex flex-wrap gap-5">
              {searchQuery.data.items.map((item) => (
                <TitleCard key={item.id} item={item} />
              ))}
            </div>
          ) : (
            <div className="p-10 rounded-2xl bg-brand-negro-card border border-brand-azul/40 text-center space-y-2">
              <p className="text-sm text-brand-blanco font-medium">
                No encontramos títulos con ese filtro.
              </p>
              <p className="text-xs text-brand-gris-light">
                Probá con otro nombre o limpiá los filtros.
              </p>
            </div>
          )}
        </main>
      ) : homeQuery.isPending ? (
        <div className="max-w-7xl mx-auto px-6 py-24 text-center font-mono text-sm text-brand-arena animate-pulse">
          Cargando catálogo de {activeProfile?.name}...
        </div>
      ) : !homeData || homeData.totalCount === 0 ? (
        <main className="max-w-4xl mx-auto px-6 py-16">
          <div className="p-8 sm:p-10 rounded-3xl bg-gradient-to-br from-brand-negro-card to-brand-azul/30 border border-brand-azul/60 shadow-2xl space-y-6">
            <div className="w-12 h-12 rounded-2xl bg-brand-negro-surface border border-brand-arena/50 flex items-center justify-center">
              <HardDrive className="w-6 h-6 text-brand-arena" />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-mono uppercase tracking-widest text-brand-arena">
                Biblioteca Vacía
              </p>
              <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold">
                Todavía no hay películas ni series indexadas
              </h1>
              <p className="text-sm text-brand-gris-light leading-relaxed max-w-2xl">
                {user?.role === 'ADMIN'
                  ? 'Agregá las carpetas de tus discos (WD / Seagate) en la pestaña "Discos y Escaneo" del Panel Admin y presioná Escanear para poblar CondorTV automáticamente con TMDB.'
                  : 'El administrador todavía está indexando las películas y series de los discos. Volvé en unos minutos.'}
              </p>
            </div>

            {user?.role === 'ADMIN' && (
              <Link
                to="/admin?tab=library"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-sm hover:brightness-110 transition"
              >
                <Shield className="w-4 h-4" />
                Configurar Discos y Escanear
              </Link>
            )}
          </div>
        </main>
      ) : (
        <div className="space-y-10 pb-16">
          {featured && (
            <section className="relative min-h-[380px] sm:min-h-[460px] flex items-end border-b border-brand-azul/40 overflow-hidden">
              {featuredBackdrop ? (
                <img
                  src={featuredBackdrop}
                  alt={featured.title}
                  className="absolute inset-0 w-full h-full object-cover opacity-45"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-brand-azul/40 to-brand-negro" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-brand-negro via-brand-negro/70 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-r from-brand-negro via-brand-negro/65 to-transparent" />

              <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 py-10 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="px-2.5 py-0.5 rounded-full bg-brand-arena text-brand-negro font-semibold">
                    DESTACADO
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-brand-negro-surface/90 border border-brand-azul/60 text-brand-blanco">
                    {featured.type === 'MOVIE' ? 'PELÍCULA' : 'SERIE'}
                  </span>
                  {featured.releaseYear && (
                    <span className="text-brand-gris-light">{featured.releaseYear}</span>
                  )}
                  {featured.tmdbRating !== null && featured.tmdbRating > 0 && (
                    <span className="inline-flex items-center gap-1 text-brand-arena-light">
                      <Star className="w-3.5 h-3.5 fill-brand-arena text-brand-arena" />
                      {featured.tmdbRating.toFixed(1)}
                    </span>
                  )}
                </div>

                <h1 className="font-[var(--font-display)] text-3xl sm:text-5xl font-bold tracking-tight max-w-2xl">
                  {featured.title}
                </h1>

                {featured.genres.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {featured.genres.slice(0, 4).map((g) => (
                      <span
                        key={g}
                        className="px-2.5 py-1 rounded-lg bg-brand-negro-surface/80 border border-brand-azul/60 text-xs text-brand-gris-light"
                      >
                        {g}
                      </span>
                    ))}
                  </div>
                )}

                <div className="pt-2 flex flex-wrap gap-3">
                  <Link
                    to={`/title/${featured.id}`}
                    className="px-6 py-3 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-sm inline-flex items-center gap-2 hover:brightness-110 transition"
                  >
                    <Info className="w-4 h-4" />
                    Ver y Reproducir
                  </Link>
                  <span className="px-4 py-3 rounded-xl bg-brand-negro-card/85 border border-brand-azul/50 text-xs font-mono text-brand-gris-light inline-flex items-center gap-2">
                    <Film className="w-4 h-4 text-brand-arena" />
                    {homeData.totalCount} títulos en biblioteca
                  </span>
                </div>
              </div>
            </section>
          )}

          <main className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <ContinueWatchingCarousel items={homeData.continueWatching} />
            <MediaCarousel title="Mi Lista" items={homeData.watchlist} />
            <MediaCarousel title="Recién Agregados" items={homeData.recent} />
            <MediaCarousel title="Películas" items={homeData.movies} />
            <MediaCarousel title="Series" items={homeData.series} />
            {homeData.genres.map((group) => (
              <MediaCarousel key={group.genre} title={group.genre} items={group.items} />
            ))}
          </main>
        </div>
      )}
    </div>
  );
}
