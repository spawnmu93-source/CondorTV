import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AVATAR_PRESETS, type AvatarKey, type ProfileDto } from '@condortv/shared';
import { Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ApiError } from '../api/client';
import { profilesApi } from '../api/endpoints';
import { Navbar } from '../components/Navbar';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { useAuthStore } from '../stores/authStore';

export function ProfilesPage() {
  const navigate = useNavigate();
  const {
    profiles,
    unlockedProfileIds,
    setProfiles,
    selectProfile,
    markProfileUnlocked,
  } = useAuthStore();

  const [manageMode, setManageMode] = useState(false);
  const [pinTarget, setPinTarget] = useState<ProfileDto | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinLoading, setPinLoading] = useState(false);

  const [editorMode, setEditorMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingProfile, setEditingProfile] = useState<ProfileDto | null>(null);
  const [formName, setFormName] = useState('');
  const [formAvatar, setFormAvatar] = useState<AvatarKey>('condor-arena');
  const [formPin, setFormPin] = useState('');
  const [clearExistingPin, setClearExistingPin] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  useEffect(() => {
    profilesApi
      .list()
      .then((res) => setProfiles(res.profiles))
      .catch(() => {
        // Handled by client auth flow if expired
      });
  }, [setProfiles]);

  const openCreateModal = () => {
    setEditorMode('create');
    setEditingProfile(null);
    setFormName('');
    setFormAvatar('condor-arena');
    setFormPin('');
    setClearExistingPin(false);
    setFormError(null);
  };

  const openEditModal = (profile: ProfileDto) => {
    setEditorMode('edit');
    setEditingProfile(profile);
    setFormName(profile.name);
    setFormAvatar(profile.avatarKey);
    setFormPin('');
    setClearExistingPin(false);
    setFormError(null);
  };

  const handleProfileClick = (profile: ProfileDto) => {
    if (manageMode) {
      openEditModal(profile);
      return;
    }

    if (profile.hasPin && !unlockedProfileIds.includes(profile.id)) {
      setPinTarget(profile);
      setPinInput('');
      setPinError(null);
      return;
    }

    selectProfile(profile);
    navigate('/');
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinTarget) return;
    setPinError(null);
    setPinLoading(true);
    try {
      await profilesApi.verifyPin(pinTarget.id, pinInput);
      markProfileUnlocked(pinTarget.id);
      selectProfile(pinTarget);
      setPinTarget(null);
      navigate('/');
    } catch (err) {
      setPinError(err instanceof ApiError ? err.message : 'PIN inválido');
    } finally {
      setPinLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormLoading(true);
    try {
      if (editorMode === 'create') {
        await profilesApi.create({
          name: formName.trim(),
          avatarKey: formAvatar,
          pin: formPin.trim() ? formPin.trim() : undefined,
        });
      } else if (editorMode === 'edit' && editingProfile) {
        await profilesApi.update(editingProfile.id, {
          name: formName.trim(),
          avatarKey: formAvatar,
          pin: clearExistingPin ? null : formPin.trim() ? formPin.trim() : undefined,
        });
      }
      const updated = await profilesApi.list();
      setProfiles(updated.profiles);
      setEditorMode('closed');
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Error al guardar el perfil');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteProfile = async () => {
    if (!editingProfile) return;
    setFormError(null);
    setFormLoading(true);
    try {
      await profilesApi.remove(editingProfile.id);
      const updated = await profilesApi.list();
      setProfiles(updated.profiles);
      setEditorMode('closed');
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'No se pudo eliminar');
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-negro text-brand-blanco flex flex-col">
      <Navbar />

      <main className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="max-w-4xl w-full text-center space-y-10">
          <div className="space-y-2">
            <p className="text-xs font-mono uppercase tracking-widest text-brand-arena">
              Selector Multiperfil
            </p>
            <h1 className="font-[var(--font-display)] text-3xl sm:text-4xl font-bold tracking-tight">
              {manageMode ? 'Administrar perfiles' : '¿Quién está viendo ahora?'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-8">
            {profiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => handleProfileClick(profile)}
                className="group flex flex-col items-center gap-3 cursor-pointer focus:outline-none"
              >
                <div className="relative">
                  <ProfileAvatar
                    avatarKey={profile.avatarKey}
                    size="lg"
                    hasPin={profile.hasPin}
                    className="group-hover:scale-105 group-hover:border-brand-arena"
                  />
                  {manageMode && (
                    <div className="absolute inset-0 rounded-2xl bg-brand-negro/70 flex items-center justify-center border border-brand-arena">
                      <Pencil className="w-6 h-6 text-brand-arena" />
                    </div>
                  )}
                </div>
                <span className="text-sm font-medium text-brand-gris-light group-hover:text-brand-blanco transition">
                  {profile.name}
                </span>
              </button>
            ))}

            {profiles.length < 5 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="group flex flex-col items-center gap-3 cursor-pointer focus:outline-none"
              >
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border border-dashed border-brand-azul/80 bg-brand-negro-card/60 group-hover:border-brand-arena group-hover:bg-brand-negro-surface flex items-center justify-center transition">
                  <Plus className="w-8 h-8 text-brand-gris-light group-hover:text-brand-arena transition" />
                </div>
                <span className="text-sm font-medium text-brand-gris-light group-hover:text-brand-blanco transition">
                  Agregar perfil
                </span>
              </button>
            )}
          </div>

          <div>
            <button
              type="button"
              onClick={() => setManageMode((v) => !v)}
              className={`px-6 py-2.5 rounded-xl text-sm font-medium border transition cursor-pointer ${
                manageMode
                  ? 'bg-brand-arena text-brand-negro border-brand-arena font-semibold'
                  : 'bg-brand-negro-card text-brand-gris-light border-brand-azul/60 hover:border-brand-arena/60 hover:text-brand-blanco'
              }`}
            >
              {manageMode ? 'Listo' : 'Administrar perfiles'}
            </button>
          </div>
        </div>
      </main>

      {/* PIN Modal */}
      {pinTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/60 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-brand-arena" />
                <h2 className="font-[var(--font-display)] font-semibold">
                  Perfil: {pinTarget.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPinTarget(null)}
                className="text-brand-gris-light hover:text-brand-blanco cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleVerifyPin} className="space-y-4">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                autoFocus
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                placeholder="PIN de 4 dígitos"
                className="w-full px-4 py-3 text-center tracking-[0.5em] font-mono text-lg rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-brand-blanco focus:outline-none focus:border-brand-arena"
              />
              {pinError && (
                <p className="text-xs text-rose-300 text-center">{pinError}</p>
              )}
              <button
                type="submit"
                disabled={pinLoading || pinInput.length !== 4}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-sm cursor-pointer disabled:opacity-50"
              >
                {pinLoading ? 'Verificando...' : 'Desbloquear'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Profile Modal */}
      {editorMode !== 'closed' && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/60 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-[var(--font-display)] text-lg font-bold">
                {editorMode === 'create' ? 'Nuevo Perfil' : `Editar: ${editingProfile?.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditorMode('closed')}
                className="text-brand-gris-light hover:text-brand-blanco cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-brand-gris-light">Nombre</label>
                <input
                  type="text"
                  required
                  maxLength={30}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Ej: Sofi"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-sm text-brand-blanco focus:outline-none focus:border-brand-arena"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-brand-gris-light">Avatar</label>
                <div className="flex flex-wrap gap-2.5">
                  {AVATAR_PRESETS.map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => setFormAvatar(preset.key)}
                      className={`rounded-xl p-0.5 transition cursor-pointer ${
                        formAvatar === preset.key
                          ? 'ring-2 ring-brand-arena scale-105'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                    >
                      <ProfileAvatar avatarKey={preset.key} size="md" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-brand-gris-light">
                  PIN de 4 dígitos (opcional)
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={formPin}
                  onChange={(e) => {
                    setFormPin(e.target.value.replace(/\D/g, ''));
                    setClearExistingPin(false);
                  }}
                  placeholder={
                    editingProfile?.hasPin ? 'Dejá vacío para mantener el actual' : 'Ej: 1234'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-sm font-mono text-brand-blanco focus:outline-none focus:border-brand-arena"
                />
                {editorMode === 'edit' && editingProfile?.hasPin && (
                  <label className="flex items-center gap-2 text-xs text-brand-gris-light pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={clearExistingPin}
                      onChange={(e) => setClearExistingPin(e.target.checked)}
                      className="accent-[#c29a68]"
                    />
                    Quitar PIN de este perfil
                  </label>
                )}
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-xs text-rose-300">
                  {formError}
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                {editorMode === 'edit' && profiles.length > 1 && (
                  <button
                    type="button"
                    disabled={formLoading}
                    onClick={handleDeleteProfile}
                    className="px-4 py-2.5 rounded-xl border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 text-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Eliminar
                  </button>
                )}
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-sm cursor-pointer disabled:opacity-50"
                >
                  {formLoading ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
