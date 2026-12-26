import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Film, LogIn } from 'lucide-react';
import { ApiError } from '../api/client';
import { authApi } from '../api/endpoints';
import { useAuthStore } from '../stores/authStore';

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const selectProfile = useAuthStore((s) => s.selectProfile);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const auth = await authApi.login({
        email,
        password,
        deviceLabel: navigator.userAgent.slice(0, 60),
      });
      setSession(auth);
      if (auth.profiles.length === 1 && auth.profiles[0] && !auth.profiles[0].hasPin) {
        selectProfile(auth.profiles[0]);
        navigate('/');
      } else {
        navigate('/profiles');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-negro text-brand-blanco flex items-center justify-center p-6 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[720px] h-[380px] rounded-full bg-brand-azul/35 blur-[130px]" />

      <div className="relative z-10 w-full max-w-md p-8 rounded-2xl bg-brand-negro-card border border-brand-azul/50 shadow-2xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-negro-surface border border-brand-arena/50 flex items-center justify-center">
              <Film className="w-5 h-5 text-brand-arena" />
            </div>
            <div>
              <h1 className="font-[var(--font-display)] text-xl font-bold">
                Condor<span className="text-brand-arena">TV</span>
              </h1>
              <p className="text-xs font-mono text-brand-gris-light">ACCESO PRIVADO</p>
            </div>
          </div>
          <Link
            to="/diagnostics"
            className="text-xs font-mono text-brand-gris-light hover:text-brand-arena transition"
          >
            Red
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-brand-gris-light">Email</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@email.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-sm text-brand-blanco focus:outline-none focus:border-brand-arena"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-brand-gris-light">Contraseña</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-sm text-brand-blanco focus:outline-none focus:border-brand-arena"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-sm hover:brightness-110 transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <LogIn className="w-4 h-4" />
            {loading ? 'Ingresando...' : 'Iniciar Sesión'}
          </button>
        </form>

        <div className="pt-4 border-t border-brand-azul/40 text-center text-xs text-brand-gris-light">
          ¿Tenés un código de invitación?{' '}
          <Link to="/register" className="text-brand-arena hover:text-brand-arena-light font-semibold">
            Crear cuenta
          </Link>
        </div>
      </div>
    </div>
  );
}
