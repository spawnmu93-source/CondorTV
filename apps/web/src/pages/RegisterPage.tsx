import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AVATAR_PRESETS, type AvatarKey } from '@condortv/shared';
import { Film, Ticket } from 'lucide-react';
import { ApiError } from '../api/client';
import { authApi } from '../api/endpoints';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { useAuthStore } from '../stores/authStore';

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const selectProfile = useAuthStore((s) => s.selectProfile);

  const [inviteCode, setInviteCode] = useState(searchParams.get('code') ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [profileName, setProfileName] = useState('');
  const [avatarKey, setAvatarKey] = useState<AvatarKey>('cinema-gold');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const auth = await authApi.register({
        inviteCode,
        email,
        password,
        profileName,
        avatarKey,
        deviceLabel: navigator.userAgent.slice(0, 60),
      });
      setSession(auth);
      if (auth.profiles[0]) {
        selectProfile(auth.profiles[0]);
      }
      navigate('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo completar el registro');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-negro text-brand-blanco flex items-center justify-center p-6 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[720px] h-[380px] rounded-full bg-brand-azul/35 blur-[130px]" />

      <div className="relative z-10 w-full max-w-md p-8 rounded-2xl bg-brand-negro-card border border-brand-azul/50 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-negro-surface border border-brand-arena/50 flex items-center justify-center">
            <Film className="w-5 h-5 text-brand-arena" />
          </div>
          <div>
            <h1 className="font-[var(--font-display)] text-xl font-bold">
              Unirse a Condor<span className="text-brand-arena">TV</span>
            </h1>
            <p className="text-xs font-mono text-brand-gris-light">REGISTRO POR INVITACIÓN</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-brand-gris-light flex items-center gap-1.5">
              <Ticket className="w-3.5 h-3.5 text-brand-arena" />
              Código de Invitación
            </label>
            <input
              type="text"
              required
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="CND-XXXX-XXXX"
              className="w-full px-3.5 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-arena/50 text-sm font-mono tracking-wider text-brand-arena-light focus:outline-none focus:border-brand-arena"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-brand-gris-light">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="amigo@email.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-sm text-brand-blanco focus:outline-none focus:border-brand-arena"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-brand-gris-light">
              Contraseña (mín. 8 caracteres)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-sm text-brand-blanco focus:outline-none focus:border-brand-arena"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-brand-gris-light">Tu nombre o apodo</label>
            <input
              type="text"
              required
              maxLength={30}
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Ej: Lucas"
              className="w-full px-3.5 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-sm text-brand-blanco focus:outline-none focus:border-brand-arena"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-brand-gris-light">Elegí tu avatar</label>
            <div className="flex flex-wrap gap-2.5">
              {AVATAR_PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => setAvatarKey(preset.key)}
                  className={`rounded-xl p-0.5 transition cursor-pointer ${
                    avatarKey === preset.key ? 'ring-2 ring-brand-arena scale-105' : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  <ProfileAvatar avatarKey={preset.key} size="md" />
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-sm hover:brightness-110 transition cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Activando cuenta...' : 'Registrarme y Entrar'}
          </button>
        </form>

        <div className="pt-4 border-t border-brand-azul/40 text-center text-xs text-brand-gris-light">
          ¿Ya tenés cuenta?{' '}
          <Link to="/login" className="text-brand-arena hover:text-brand-arena-light font-semibold">
            Iniciar sesión
          </Link>
        </div>
      </div>
    </div>
  );
}
