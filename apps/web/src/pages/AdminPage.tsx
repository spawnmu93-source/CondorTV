import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import type { MediaType, RequestStatus, ScanResultDto } from '@condortv/shared';
import {
  Check,
  Copy,
  FolderPlus,
  HardDrive,
  MessageSquarePlus,
  Plus,
  RefreshCw,
  Shield,
  Ticket,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { adminApi, requestsApi } from '../api/endpoints';
import { Navbar } from '../components/Navbar';
import { useAuthStore } from '../stores/authStore';

export function AdminPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab =
    tabParam === 'library' ? 'library' : tabParam === 'requests' ? 'requests' : 'users';

  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const [expiresInHours, setExpiresInHours] = useState(48);
  const [latestCode, setLatestCode] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | null>(null);

  // Library root form state
  const [rootLabel, setRootLabel] = useState('');
  const [rootPath, setRootPath] = useState('');
  const [rootType, setRootType] = useState<MediaType>('MOVIE');
  const [rootError, setRootError] = useState<string | null>(null);
  const [lastScan, setLastScan] = useState<ScanResultDto | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const invitationsQuery = useQuery({
    queryKey: ['admin', 'invitations'],
    queryFn: adminApi.listInvitations,
  });

  const usersQuery = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: adminApi.listUsers,
  });

  const rootsQuery = useQuery({
    queryKey: ['admin', 'library-roots'],
    queryFn: adminApi.listLibraryRoots,
  });

  const requestsQuery = useQuery({
    queryKey: ['admin', 'requests'],
    queryFn: requestsApi.list,
  });

  const updateRequestMutation = useMutation({
    mutationFn: (vars: { id: string; status: RequestStatus; adminNote?: string | null }) =>
      adminApi.updateRequest(vars.id, { status: vars.status, adminNote: vars.adminNote }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'requests'] });
      queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
  });

  const createInviteMutation = useMutation({
    mutationFn: () => adminApi.createInvitation({ expiresInHours }),
    onSuccess: (res) => {
      setLatestCode(res.code);
      queryClient.invalidateQueries({ queryKey: ['admin', 'invitations'] });
    },
  });

  const deleteInviteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteInvitation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'invitations'] });
    },
  });

  const toggleUserMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminApi.updateUser(id, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });

  const createRootMutation = useMutation({
    mutationFn: () =>
      adminApi.createLibraryRoot({
        label: rootLabel.trim(),
        path: rootPath.trim(),
        mediaType: rootType,
      }),
    onSuccess: () => {
      setRootLabel('');
      setRootPath('');
      setRootError(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'library-roots'] });
    },
    onError: (err) => {
      setRootError(err instanceof ApiError ? err.message : 'No se pudo agregar la ruta');
    },
  });

  const toggleRootMutation = useMutation({
    mutationFn: ({ id, isEnabled }: { id: string; isEnabled: boolean }) =>
      adminApi.updateLibraryRoot(id, { isEnabled }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'library-roots'] });
    },
  });

  const deleteRootMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteLibraryRoot(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'library-roots'] });
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
  });

  const scanMutation = useMutation({
    mutationFn: (rootId?: string) => adminApi.scanLibrary(rootId),
    onSuccess: (res) => {
      setLastScan(res.result);
      setScanError(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'library-roots'] });
      queryClient.invalidateQueries({ queryKey: ['catalog'] });
    },
    onError: (err) => {
      setScanError(err instanceof ApiError ? err.message : 'Error durante el escaneo');
    },
  });

  const copyText = async (text: string, key: 'code' | 'link') => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const inviteShareUrl = latestCode
    ? `${window.location.origin}/register?code=${encodeURIComponent(latestCode)}`
    : '';

  return (
    <div className="min-h-screen bg-brand-negro text-brand-blanco">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-negro-card border border-brand-arena/40 flex items-center justify-center">
              <Shield className="w-5 h-5 text-brand-arena" />
            </div>
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-brand-arena">
                Administración
              </p>
              <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold">
                Panel CondorTV
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchParams({ tab: 'users' })}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center gap-2 ${
                activeTab === 'users'
                  ? 'bg-brand-arena text-brand-negro border-brand-arena'
                  : 'bg-brand-negro-card text-brand-gris-light border-brand-azul/50 hover:text-brand-blanco'
              }`}
            >
              <Users className="w-4 h-4" />
              Invitaciones y Amigos
            </button>
            <button
              type="button"
              onClick={() => setSearchParams({ tab: 'library' })}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center gap-2 ${
                activeTab === 'library'
                  ? 'bg-brand-arena text-brand-negro border-brand-arena'
                  : 'bg-brand-negro-card text-brand-gris-light border-brand-azul/50 hover:text-brand-blanco'
              }`}
            >
              <HardDrive className="w-4 h-4" />
              Discos y Escaneo
            </button>
            <button
              type="button"
              onClick={() => setSearchParams({ tab: 'requests' })}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center gap-2 ${
                activeTab === 'requests'
                  ? 'bg-brand-arena text-brand-negro border-brand-arena'
                  : 'bg-brand-negro-card text-brand-gris-light border-brand-azul/50 hover:text-brand-blanco'
              }`}
            >
              <MessageSquarePlus className="w-4 h-4" />
              Pedidos ({requestsQuery.data?.requests.filter((r) => r.status === 'PENDING').length ?? 0})
            </button>
          </div>
        </div>

        {activeTab === 'users' ? (
          <>
            {/* Invite Generator */}
            <section className="p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/50 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-[var(--font-display)] text-lg font-semibold flex items-center gap-2">
                    <Ticket className="w-4 h-4 text-brand-arena" />
                    Generar Invitación de Un Solo Uso
                  </h2>
                  <p className="text-xs text-brand-gris-light mt-1">
                    Compartí el enlace con tus amigos para que creen su cuenta privada en CondorTV.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <select
                    value={expiresInHours}
                    onChange={(e) => setExpiresInHours(Number(e.target.value))}
                    className="px-3 py-2 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-xs font-mono text-brand-blanco focus:outline-none focus:border-brand-arena"
                  >
                    <option value={24}>Expira en 24 hs</option>
                    <option value={48}>Expira en 48 hs</option>
                    <option value={168}>Expira en 7 días</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => createInviteMutation.mutate()}
                    disabled={createInviteMutation.isPending}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-sm flex items-center gap-1.5 cursor-pointer hover:brightness-110 disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    Crear Invitación
                  </button>
                </div>
              </div>

              {latestCode && (
                <div className="p-4 rounded-xl bg-brand-negro-surface border border-brand-arena/50 space-y-3">
                  <div className="text-xs font-mono text-brand-arena">
                    INVITACIÓN GENERADA (COPIALA AHORA)
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg bg-brand-negro border border-brand-azul/50">
                      <span className="font-mono text-sm font-bold tracking-wider text-brand-blanco">
                        {latestCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(latestCode, 'code')}
                        className="text-xs text-brand-arena hover:text-brand-arena-light flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'code' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        Código
                      </button>
                    </div>

                    <div className="flex-1 flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg bg-brand-negro border border-brand-azul/50 min-w-0">
                      <span className="font-mono text-xs text-brand-gris-light truncate">
                        {inviteShareUrl}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText(inviteShareUrl, 'link')}
                        className="text-xs text-brand-arena hover:text-brand-arena-light flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copiedKey === 'link' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        Copiar Link
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-brand-azul/40 text-xs font-mono text-brand-gris-light">
                      <th className="py-2.5 pr-4">Código</th>
                      <th className="py-2.5 pr-4">Estado</th>
                      <th className="py-2.5 pr-4">Usada por</th>
                      <th className="py-2.5 pr-4">Expira</th>
                      <th className="py-2.5 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-azul/30">
                    {invitationsQuery.data?.invitations.map((inv) => {
                      const expired = !inv.usedAt && new Date(inv.expiresAt).getTime() <= Date.now();
                      return (
                        <tr key={inv.id}>
                          <td className="py-3 pr-4 font-mono text-xs text-brand-blanco">
                            CND-****-{inv.codeHint}
                          </td>
                          <td className="py-3 pr-4">
                            {inv.usedAt ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                Usada
                              </span>
                            ) : expired ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-brand-gris/20 text-brand-gris-light border border-brand-gris/40">
                                Expirada
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-brand-arena/15 text-brand-arena-light border border-brand-arena/40">
                                Disponible
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-4 text-xs text-brand-gris-light">
                            {inv.usedByEmail ?? '—'}
                          </td>
                          <td className="py-3 pr-4 text-xs font-mono text-brand-gris-light">
                            {new Date(inv.expiresAt).toLocaleDateString('es-AR')}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() => deleteInviteMutation.mutate(inv.id)}
                              className="p-1.5 rounded-lg text-brand-gris-light hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {invitationsQuery.data?.invitations.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-xs text-brand-gris-light">
                          Todavía no generaste invitaciones.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Users Management */}
            <section className="p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/50 space-y-4">
              <h2 className="font-[var(--font-display)] text-lg font-semibold flex items-center gap-2">
                <Users className="w-4 h-4 text-brand-arena" />
                Cuentas Registradas
              </h2>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-brand-azul/40 text-xs font-mono text-brand-gris-light">
                      <th className="py-2.5 pr-4">Email</th>
                      <th className="py-2.5 pr-4">Rol</th>
                      <th className="py-2.5 pr-4">Estado</th>
                      <th className="py-2.5 text-right">Acceso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-azul/30">
                    {usersQuery.data?.users.map((u) => {
                      const isSelf = u.id === currentUser?.id;
                      return (
                        <tr key={u.id}>
                          <td className="py-3 pr-4 text-sm text-brand-blanco">{u.email}</td>
                          <td className="py-3 pr-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${
                                u.role === 'ADMIN'
                                  ? 'bg-brand-arena/20 text-brand-arena-light border border-brand-arena/40'
                                  : 'bg-brand-azul/50 text-brand-gris-light border border-brand-azul'
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${
                                u.isActive
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-rose-500/15 text-rose-300'
                              }`}
                            >
                              {u.isActive ? 'Activo' : 'Deshabilitado'}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() =>
                                  toggleUserMutation.mutate({ id: u.id, isActive: !u.isActive })
                                }
                                className="px-3 py-1.5 rounded-lg text-xs border border-brand-azul/60 hover:border-brand-arena/60 inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                {u.isActive ? (
                                  <>
                                    <UserX className="w-3.5 h-3.5 text-rose-300" />
                                    Suspender
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5 text-emerald-300" />
                                    Reactivar
                                  </>
                                )}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : activeTab === 'library' ? (
          /* Library Roots & Scanner Tab */
          <>
            <section className="p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/50 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-[var(--font-display)] text-lg font-semibold flex items-center gap-2">
                    <FolderPlus className="w-4 h-4 text-brand-arena" />
                    Carpetas y Discos Locales (.mp4)
                  </h2>
                  <p className="text-xs text-brand-gris-light mt-1">
                    Registrá las carpetas de películas y series en tus discos WD / Seagate.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => scanMutation.mutate(undefined)}
                  disabled={scanMutation.isPending || (rootsQuery.data?.roots.length ?? 0) === 0}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-sm inline-flex items-center gap-2 cursor-pointer hover:brightness-110 disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${scanMutation.isPending ? 'animate-spin' : ''}`} />
                  {scanMutation.isPending ? 'Escaneando...' : 'Escanear Toda la Biblioteca'}
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createRootMutation.mutate();
                }}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl bg-brand-negro-surface border border-brand-azul/50"
              >
                <input
                  type="text"
                  required
                  value={rootLabel}
                  onChange={(e) => setRootLabel(e.target.value)}
                  placeholder="Etiqueta (ej: WD Purple Pelis)"
                  className="md:col-span-3 px-3.5 py-2 rounded-xl bg-brand-negro border border-brand-azul/60 text-sm text-brand-blanco focus:outline-none focus:border-brand-arena"
                />
                <input
                  type="text"
                  required
                  value={rootPath}
                  onChange={(e) => setRootPath(e.target.value)}
                  placeholder="Ruta absoluta (ej: D:\Peliculas)"
                  className="md:col-span-5 px-3.5 py-2 rounded-xl bg-brand-negro border border-brand-azul/60 text-sm font-mono text-brand-blanco focus:outline-none focus:border-brand-arena"
                />
                <select
                  value={rootType}
                  onChange={(e) => setRootType(e.target.value as MediaType)}
                  className="md:col-span-2 px-3 py-2 rounded-xl bg-brand-negro border border-brand-azul/60 text-xs font-mono text-brand-blanco focus:outline-none focus:border-brand-arena"
                >
                  <option value="MOVIE">Películas</option>
                  <option value="SERIES">Series</option>
                </select>
                <button
                  type="submit"
                  disabled={createRootMutation.isPending}
                  className="md:col-span-2 px-4 py-2 rounded-xl bg-brand-azul/80 hover:bg-brand-arena hover:text-brand-negro text-brand-blanco font-semibold text-sm transition cursor-pointer disabled:opacity-50"
                >
                  Agregar
                </button>
                {rootError && (
                  <p className="md:col-span-12 text-xs text-rose-300">{rootError}</p>
                )}
              </form>

              {scanError && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/40 text-xs text-rose-300">
                  {scanError}
                </div>
              )}

              {lastScan && (
                <div className="p-4 rounded-xl bg-brand-negro-surface border border-brand-arena/40 space-y-2 text-xs font-mono">
                  <div className="text-brand-arena font-semibold">
                    ESCANEO COMPLETADO EN {(lastScan.durationMs / 1000).toFixed(1)}s
                  </div>
                  <div className="flex flex-wrap gap-4 text-brand-blanco">
                    <span>Archivos vistos: {lastScan.scannedFiles}</span>
                    <span>Sin cambios: {lastScan.skippedUnchanged}</span>
                    <span className="text-emerald-300">Títulos nuevos: {lastScan.addedTitles}</span>
                    <span className="text-emerald-300">
                      Episodios nuevos: {lastScan.addedEpisodes}
                    </span>
                    <span>Archivos actualizados: {lastScan.updatedFiles}</span>
                    {lastScan.missingFiles > 0 && (
                      <span className="text-amber-300">Ausentes: {lastScan.missingFiles}</span>
                    )}
                  </div>
                  {lastScan.errors.length > 0 && (
                    <ul className="pt-2 space-y-1 text-amber-300 max-h-40 overflow-y-auto">
                      {lastScan.errors.map((err, i) => (
                        <li key={i}>• {err}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-brand-azul/40 text-xs font-mono text-brand-gris-light">
                      <th className="py-2.5 pr-4">Etiqueta</th>
                      <th className="py-2.5 pr-4">Ruta</th>
                      <th className="py-2.5 pr-4">Tipo</th>
                      <th className="py-2.5 pr-4">Último escaneo</th>
                      <th className="py-2.5 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-azul/30">
                    {rootsQuery.data?.roots.map((root) => (
                      <tr key={root.id}>
                        <td className="py-3 pr-4 font-medium text-brand-blanco">{root.label}</td>
                        <td className="py-3 pr-4 font-mono text-xs text-brand-gris-light">
                          {root.path}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-brand-azul/50 border border-brand-azul text-brand-blanco">
                            {root.mediaType === 'MOVIE' ? 'Películas' : 'Series'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-brand-gris-light">
                          {root.lastScannedAt
                            ? new Date(root.lastScannedAt).toLocaleString('es-AR')
                            : 'Nunca'}
                        </td>
                        <td className="py-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => scanMutation.mutate(root.id)}
                            disabled={scanMutation.isPending}
                            className="px-2.5 py-1 rounded-lg text-xs border border-brand-arena/40 text-brand-arena hover:bg-brand-arena/10 cursor-pointer"
                          >
                            Escanear
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              toggleRootMutation.mutate({
                                id: root.id,
                                isEnabled: !root.isEnabled,
                              })
                            }
                            className="px-2.5 py-1 rounded-lg text-xs border border-brand-azul/60 text-brand-gris-light hover:text-brand-blanco cursor-pointer"
                          >
                            {root.isEnabled ? 'Activa' : 'Pausada'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteRootMutation.mutate(root.id)}
                            className="p-1.5 rounded-lg text-brand-gris-light hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer align-middle"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {rootsQuery.data?.roots.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-xs text-brand-gris-light">
                          Agregá tu primera carpeta de películas o series arriba.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : (
          <section className="p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/50 space-y-4">
            <h2 className="font-[var(--font-display)] text-lg font-semibold flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-brand-arena" />
              Gestión de Pedidos de Amigos
            </h2>

            <div className="space-y-3">
              {requestsQuery.data?.requests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-xl bg-brand-negro-surface border border-brand-azul/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono text-brand-arena">
                      {req.mediaType} · {req.releaseYear ?? '—'} · {req.votesCount} votos · Pedido por{' '}
                      {req.requestedByName}
                    </div>
                    <div className="font-semibold text-sm text-brand-blanco">{req.title}</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={req.status}
                      onChange={(e) =>
                        updateRequestMutation.mutate({
                          id: req.id,
                          status: e.target.value as RequestStatus,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-brand-negro border border-brand-azul/60 text-xs font-mono text-brand-blanco focus:outline-none focus:border-brand-arena"
                    >
                      <option value="PENDING">Pendiente</option>
                      <option value="APPROVED">Aprobado</option>
                      <option value="AVAILABLE">Disponible</option>
                      <option value="REJECTED">Rechazado</option>
                    </select>
                  </div>
                </div>
              ))}

              {requestsQuery.data?.requests.length === 0 && (
                <p className="text-xs text-brand-gris-light py-6 text-center">
                  Todavía no hay pedidos de tus amigos.
                </p>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
