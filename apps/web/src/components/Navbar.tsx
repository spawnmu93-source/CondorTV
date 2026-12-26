import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Activity, ChevronDown, Film, LogOut, MessageSquarePlus, Shield, Users } from 'lucide-react';
import { authApi } from '../api/endpoints';
import { useAuthStore } from '../stores/authStore';
import { ProfileAvatar } from './ProfileAvatar';

export function Navbar() {
  const { user, activeProfile, refreshToken, clearActiveProfile, clearSession } = useAuthStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    setMenuOpen(false);
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken);
      } catch {
        // Ignore network errors on logout
      }
    }
    clearSession();
    navigate('/login');
  };

  const handleSwitchProfile = () => {
    setMenuOpen(false);
    clearActiveProfile();
    navigate('/profiles');
  };

  const navLinkClass = (path: string) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium transition ${
      location.pathname === path
        ? 'text-brand-arena bg-brand-azul/40'
        : 'text-brand-gris-light hover:text-brand-blanco hover:bg-brand-negro-surface/60'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-brand-azul/50 bg-brand-negro/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand-negro-surface border border-brand-arena/40 flex items-center justify-center shadow-lg">
              <Film className="w-5 h-5 text-brand-arena" />
            </div>
            <span className="font-[var(--font-display)] font-bold tracking-tight text-lg text-brand-blanco">
              Condor<span className="text-brand-arena">TV</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            <Link to="/" className={navLinkClass('/')}>
              Inicio
            </Link>
            {activeProfile && (
              <Link to="/requests" className={navLinkClass('/requests')}>
                Pedidos
              </Link>
            )}
            {user?.role === 'ADMIN' && (
              <Link to="/admin" className={navLinkClass('/admin')}>
                Admin
              </Link>
            )}
            <Link to="/diagnostics" className={navLinkClass('/diagnostics')}>
              Diagnóstico
            </Link>
          </nav>
        </div>

        <div className="relative">
          {activeProfile ? (
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl bg-brand-negro-card border border-brand-azul/50 hover:border-brand-arena/50 transition cursor-pointer"
            >
              <ProfileAvatar avatarKey={activeProfile.avatarKey} size="sm" />
              <span className="text-sm font-medium text-brand-blanco hidden sm:inline">
                {activeProfile.name}
              </span>
              <ChevronDown className="w-4 h-4 text-brand-gris-light" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-brand-negro-card border border-brand-azul/50 text-xs font-medium text-brand-gris-light hover:text-brand-blanco transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Salir
            </button>
          )}

          {menuOpen && activeProfile && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-brand-negro-surface border border-brand-azul/60 shadow-2xl py-2 z-50">
                <div className="px-4 py-2 border-b border-brand-azul/40">
                  <div className="text-sm font-semibold text-brand-blanco">
                    {activeProfile.name}
                  </div>
                  <div className="text-xs font-mono text-brand-gris-light truncate">
                    {user?.email}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSwitchProfile}
                  className="w-full px-4 py-2.5 text-left text-sm text-brand-blanco hover:bg-brand-azul/40 flex items-center gap-2.5 cursor-pointer"
                >
                  <Users className="w-4 h-4 text-brand-arena" />
                  Cambiar perfil
                </button>

                <Link
                  to="/requests"
                  onClick={() => setMenuOpen(false)}
                  className="w-full px-4 py-2.5 text-left text-sm text-brand-blanco hover:bg-brand-azul/40 flex items-center gap-2.5"
                >
                  <MessageSquarePlus className="w-4 h-4 text-brand-arena" />
                  Pedidos de Títulos
                </Link>

                {user?.role === 'ADMIN' && (
                  <Link
                    to="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="w-full px-4 py-2.5 text-left text-sm text-brand-blanco hover:bg-brand-azul/40 flex items-center gap-2.5"
                  >
                    <Shield className="w-4 h-4 text-brand-arena" />
                    Panel Admin &amp; Invitaciones
                  </Link>
                )}

                <Link
                  to="/diagnostics"
                  onClick={() => setMenuOpen(false)}
                  className="w-full px-4 py-2.5 text-left text-sm text-brand-blanco hover:bg-brand-azul/40 flex items-center gap-2.5"
                >
                  <Activity className="w-4 h-4 text-brand-arena" />
                  Diagnóstico de Red
                </Link>

                <div className="my-1 border-t border-brand-azul/40" />

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full px-4 py-2.5 text-left text-sm text-rose-300 hover:bg-rose-500/10 flex items-center gap-2.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Cerrar sesión
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
