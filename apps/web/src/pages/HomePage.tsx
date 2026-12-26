import { Link } from 'react-router-dom';
import { Bookmark, Clock, Film, HardDrive, Shield, Sparkles, Star, Users } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuthStore } from '../stores/authStore';

export function HomePage() {
  const { user, activeProfile } = useAuthStore();

  return (
    <div className="min-h-screen bg-brand-negro text-brand-blanco relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[820px] h-[420px] rounded-full bg-brand-azul/30 blur-[140px]" />

      <Navbar />

      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* Hero */}
        <section className="p-8 sm:p-10 rounded-3xl bg-gradient-to-br from-brand-negro-card via-brand-negro-card to-brand-azul/40 border border-brand-azul/60 shadow-2xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-arena/15 border border-brand-arena/40 text-xs font-mono text-brand-arena-light">
            <Sparkles className="w-3.5 h-3.5" />
            Perfil activo: {activeProfile?.name}
          </div>

          <h1 className="font-[var(--font-display)] text-3xl sm:text-5xl font-bold tracking-tight max-w-3xl">
            Tu cine privado en <span className="text-brand-arena">CondorTV</span> está listo.
          </h1>

          <p className="text-sm sm:text-base text-brand-gris-light max-w-2xl leading-relaxed">
            La identidad por invitación y el selector multiperfil ya están funcionando con memoria
            aislada para <strong className="text-brand-blanco">{activeProfile?.name}</strong>. En
            la siguiente fase conectaremos tus discos locales y TMDB para poblar el catálogo.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            {user?.role === 'ADMIN' && (
              <Link
                to="/admin"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-sm inline-flex items-center gap-2 hover:brightness-110 transition"
              >
                <Shield className="w-4 h-4" />
                Invitar Amigos
              </Link>
            )}
            <Link
              to="/profiles"
              className="px-5 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 hover:border-brand-arena/50 text-sm font-medium inline-flex items-center gap-2 transition"
            >
              <Users className="w-4 h-4 text-brand-arena" />
              Cambiar o Editar Perfiles
            </Link>
          </div>
        </section>

        {/* Upcoming Phases Preview */}
        <section className="space-y-4">
          <h2 className="font-[var(--font-display)] text-lg font-semibold text-brand-blanco">
            Módulos de este perfil ({activeProfile?.name})
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                icon: HardDrive,
                phase: 'FASE 2',
                title: 'Catálogo Multi-Disco + TMDB',
                desc: 'Escaneo de tus discos WD y Seagate con posters, sinopsis y episodios en español latino.',
              },
              {
                icon: Clock,
                phase: 'FASE 3',
                title: 'Seguir Viendo',
                desc: 'Retomá películas y series exactamente en el segundo donde pausaste desde cualquier dispositivo.',
              },
              {
                icon: Bookmark,
                phase: 'FASE 3',
                title: 'Mi Lista Privada',
                desc: 'Marcadores personales de películas y series guardadas exclusivamente para este perfil.',
              },
              {
                icon: Star,
                phase: 'FASE 4',
                title: 'Calificaciones entre Amigos',
                desc: 'Puntaje "Nota CondorTV" y reseñas cortas con protección anti-spoilers.',
              },
              {
                icon: Film,
                phase: 'FASE 4',
                title: 'Pedidos vía TMDB',
                desc: 'Buscá estrenos que faltan y votá pedidos para sumarlos al disco.',
              },
              {
                icon: Users,
                phase: 'FASE 5',
                title: 'Watch Party Sincronizado',
                desc: 'Salas privadas en tiempo real con reproducción sincronizada y chat en vivo.',
              },
            ].map((card) => (
              <div
                key={card.title}
                className="p-5 rounded-2xl bg-brand-negro-card border border-brand-azul/40 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-brand-arena">{card.phase}</span>
                  <card.icon className="w-4 h-4 text-brand-arena" />
                </div>
                <h3 className="font-[var(--font-display)] font-semibold text-base">
                  {card.title}
                </h3>
                <p className="text-xs text-brand-gris-light leading-relaxed">{card.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
