import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Plus, Shield, Ticket, Trash2, UserCheck, UserX, Users } from 'lucide-react';
import { adminApi } from '../api/endpoints';
import { Navbar } from '../components/Navbar';
import { useAuthStore } from '../stores/authStore';

export function AdminPage() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const [expiresInHours, setExpiresInHours] = useState(48);
  const [latestCode, setLatestCode] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'code' | 'link' | null>(null);

  const invitationsQuery = useQuery({
    queryKey: ['admin', 'invitations'],
    queryFn: adminApi.listInvitations,
  });

  const usersQuery = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: adminApi.listUsers,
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

      <main className="max-w-6xl mx-auto px-6 py-10 space-y-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-negro-card border border-brand-arena/40 flex items-center justify-center">
            <Shield className="w-5 h-5 text-brand-arena" />
          </div>
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-brand-arena">
              Administración
            </p>
            <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold">
              Invitaciones y Amigos
            </h1>
          </div>
        </div>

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
                    {copiedKey === 'code' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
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
                    {copiedKey === 'link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    Copiar Link
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Invitations List */}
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
                          title="Eliminar invitación"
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
      </main>
    </div>
  );
}
