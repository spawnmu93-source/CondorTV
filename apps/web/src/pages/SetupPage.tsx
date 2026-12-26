import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { AVATAR_PRESETS, type AvatarKey } from '@condortv/shared';
import { Film, ShieldCheck } from 'lucide-react';
import { ApiError } from '../api/client';
import { authApi } from '../api/endpoints';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { useAuthStore } from '../stores/authStore';

export function SetupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const selectProfile = useAuthStore((s) => s.selectProfile);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [profileName, setProfileName] = useState('');
  const [avatarKey, setAvatarKey] = useState<AvatarKey>('condor-arena');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const auth = await authApi.setup({
        email,
        password,
        profileName: profileName.trim() || 'Admin',
        avatarKey,
      });
      setSession(auth);
      if (auth.profiles[0]) {
        selectProfile(auth.profiles[0]);
      }
      queryClient.setQueryData(['auth', 'status'], { needsSetup: false });
      navigate('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo completar la configuración');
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
              Condor<span className="text-brand-arena">TV</span>
            </h1>
            <p className="text-xs font-mono text-brand-arena">CONFIGURACIÓN INICIAL</p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-brand-azul/30 border border-brand-arena/30 flex items-start gap-2.5 text-xs text-brand-gris-light">
          <ShieldCheck className="w-4 h-4 text-brand-arena shrink-0 mt-0.5" />
          <span>
            Creá la cuenta <strong className="text-brand-blanco">Administradora</strong> principal
            del servidor. Después vas a poder generar links de invitación para tus amigos.
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-brand-gris-light">Email de Administrador</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vos@condortech.net"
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
            <label className="text-xs font-medium text-brand-gris-light">Nombre de tu perfil</label>
            <input
              type="text"
              required
              maxLength={30}
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Ej: Matías"
              className="w-full px-3.5 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-sm text-brand-blanco focus:outline-none focus:border-brand-arena"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-brand-gris-light">Avatar inicial</label>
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
            {loading ? 'Creando administrador...' : 'Crear Administrador y Entrar'}
          </button>
        </form>
      </div>
    </div>
  );
}
