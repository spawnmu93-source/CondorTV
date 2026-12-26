import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  CheckCircle2,
  Database,
  Film,
  HardDrive,
  RefreshCw,
  Server,
  ShieldCheck,
  Wifi,
  AlertTriangle,
} from 'lucide-react';
import { DEFAULT_API_URL, fetchApiHealth } from './api/health';

const TAILSCALE_URL = 'https://msys-masterrace.tail57dc7f.ts.net';
const LOCAL_URL = 'http://localhost:4000';

export function App() {
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
  const [inputUrl, setInputUrl] = useState(DEFAULT_API_URL);

  const healthQuery = useQuery({
    queryKey: ['api-health', apiUrl],
    queryFn: () => fetchApiHealth(apiUrl),
    retry: false,
    refetchOnWindowFocus: false,
  });

  const handleApplyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputUrl.trim()) {
      setApiUrl(inputUrl.trim().replace(/\/$/, ''));
    }
  };

  const selectPreset = (url: string) => {
    setInputUrl(url);
    setApiUrl(url);
  };

  return (
    <div className="min-h-screen bg-brand-negro text-brand-blanco relative overflow-hidden">
      {/* Ambient CondorTECH glow */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full bg-brand-azul/30 blur-[130px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 w-[420px] h-[320px] rounded-full bg-brand-arena/10 blur-[120px]" />

      <header className="relative z-10 border-b border-brand-azul/50 bg-brand-negro/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-brand-negro-surface border border-brand-arena/40 flex items-center justify-center shadow-lg">
              <Film className="w-5 h-5 text-brand-arena" />
            </div>
            <div>
              <span className="font-[var(--font-display)] font-bold tracking-tight text-lg text-brand-blanco">
                Condor<span className="text-brand-arena">TV</span>
              </span>
              <span className="ml-2.5 px-2 py-0.5 text-[11px] font-mono rounded-full bg-brand-azul/60 border border-brand-arena/30 text-brand-arena-light">
                FASE 0 · DIAGNOSTIC
              </span>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-brand-gris-light">
            <span className="w-2 h-2 rounded-full bg-brand-arena animate-pulse" />
            Powered by CondorTECH Palette
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-5xl mx-auto px-6 py-10 space-y-8">
        <section className="space-y-3">
          <p className="text-xs font-mono uppercase tracking-widest text-brand-arena">
            Infraestructura Privada de Streaming
          </p>
          <h1 className="font-[var(--font-display)] text-3xl sm:text-4xl font-bold tracking-tight text-brand-blanco">
            Prueba de Red: Vercel <span className="text-brand-arena">→</span> Tailscale Serve
          </h1>
          <p className="text-sm sm:text-base text-brand-gris-light max-w-2xl leading-relaxed">
            Verificación de conectividad HTTPS Cross-Origin, CORS y Private Network Access entre el
            frontend en Vercel y tu servidor local Node.js expuesto mediante{' '}
            <code className="font-mono text-brand-arena-light bg-brand-negro-surface px-1.5 py-0.5 rounded">
              tailscale serve
            </code>
            .
          </p>
        </section>

        {/* Endpoint Selector */}
        <section className="p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/50 shadow-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-brand-blanco">
              <Wifi className="w-4 h-4 text-brand-arena" />
              Endpoint del Backend (Node.js + Fastify)
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => selectPreset(TAILSCALE_URL)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition cursor-pointer ${
                  apiUrl === TAILSCALE_URL
                    ? 'bg-brand-arena text-brand-negro border-brand-arena font-semibold'
                    : 'bg-brand-negro-surface text-brand-gris-light border-brand-azul/50 hover:border-brand-arena/50'
                }`}
              >
                Tailscale HTTPS
              </button>
              <button
                type="button"
                onClick={() => selectPreset(LOCAL_URL)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition cursor-pointer ${
                  apiUrl === LOCAL_URL
                    ? 'bg-brand-arena text-brand-negro border-brand-arena font-semibold'
                    : 'bg-brand-negro-surface text-brand-gris-light border-brand-azul/50 hover:border-brand-arena/50'
                }`}
              >
                Localhost :4000
              </button>
            </div>
          </div>

          <form onSubmit={handleApplyUrl} className="flex flex-col sm:flex-row gap-3">
            <input
              type="url"
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              placeholder="https://msys-masterrace.tail57dc7f.ts.net"
              className="flex-1 px-4 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-sm font-mono text-brand-blanco placeholder:text-brand-gris focus:outline-none focus:border-brand-arena"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-sm hover:brightness-110 transition cursor-pointer flex items-center justify-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${healthQuery.isFetching ? 'animate-spin' : ''}`} />
              Probar Conexión
            </button>
          </form>
        </section>

        {/* Health Status Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/50 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-brand-gris-light">
                Estado API
              </span>
              <Server className="w-4 h-4 text-brand-arena" />
            </div>

            {healthQuery.isPending || healthQuery.isFetching ? (
              <div className="text-sm font-mono text-brand-arena-light">Conectando...</div>
            ) : healthQuery.isSuccess ? (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-lg font-bold text-emerald-400">
                  <CheckCircle2 className="w-5 h-5" />
                  ONLINE ({healthQuery.data.latencyMs} ms)
                </div>
                <p className="text-xs font-mono text-brand-gris-light">
                  v{healthQuery.data.data.version} · {healthQuery.data.data.environment.nodeVersion}
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-base font-bold text-amber-400">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  Sin respuesta
                </div>
                <p className="text-xs font-mono text-brand-gris-light break-words">
                  {healthQuery.error instanceof Error
                    ? healthQuery.error.message
                    : 'Error de red'}
                </p>
              </div>
            )}
          </div>

          <div className="p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/50 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-brand-gris-light">
                Base de Datos
              </span>
              <Database className="w-4 h-4 text-brand-arena" />
            </div>
            {healthQuery.isSuccess ? (
              <div className="space-y-1">
                <div className="text-lg font-bold text-brand-blanco">
                  SQLite ({healthQuery.data.data.database.journalMode.toUpperCase()})
                </div>
                <p className="text-xs font-mono text-brand-gris-light">
                  {healthQuery.data.data.database.connected
                    ? 'Conexión verificada en modo concurrente'
                    : 'Desconectada'}
                </p>
              </div>
            ) : (
              <p className="text-sm font-mono text-brand-gris">Esperando respuesta...</p>
            )}
          </div>

          <div className="p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/50 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-brand-gris-light">
                Motor Multimedia
              </span>
              <HardDrive className="w-4 h-4 text-brand-arena" />
            </div>
            {healthQuery.isSuccess ? (
              <div className="space-y-1">
                <div className="text-lg font-bold text-brand-blanco">
                  FFprobe{' '}
                  {healthQuery.data.data.environment.ffmpegAvailable ? 'Detectado' : 'No hallado'}
                </div>
                <p className="text-xs font-mono text-brand-gris-light">
                  Listo para Direct Play .mp4 &amp; inspección
                </p>
              </div>
            ) : (
              <p className="text-sm font-mono text-brand-gris">Esperando respuesta...</p>
            )}
          </div>
        </section>

        {/* Next Phases Checklist */}
        <section className="p-6 rounded-2xl bg-brand-negro-card/80 border border-brand-azul/40 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-brand-blanco">
            <ShieldCheck className="w-4 h-4 text-brand-arena" />
            Hoja de Ruta de Construcción — CondorTV
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {[
              { phase: 'Fase 0', label: 'Monorepo + CORS/PNA + Tailscale Serve', active: true },
              { phase: 'Fase 1', label: 'Login Invite-Only + Selector Multiperfil', active: false },
              { phase: 'Fase 2', label: 'Scanner Multi-Disco + Catálogo TMDB', active: false },
              { phase: 'Fase 3', label: 'Direct Play .mp4 + Memoria de Usuario', active: false },
              { phase: 'Fase 4', label: 'Calificaciones + Pedidos (TMDB)', active: false },
              { phase: 'Fase 5', label: 'Watch Party en Tiempo Real (WS)', active: false },
            ].map((item) => (
              <div
                key={item.phase}
                className={`p-3.5 rounded-xl border flex items-center gap-3 ${
                  item.active
                    ? 'bg-brand-negro-surface border-brand-arena/60 text-brand-blanco'
                    : 'bg-brand-negro/60 border-brand-azul/30 text-brand-gris-light'
                }`}
              >
                <Activity
                  className={`w-4 h-4 shrink-0 ${
                    item.active ? 'text-brand-arena' : 'text-brand-gris'
                  }`}
                />
                <div>
                  <div className="font-mono text-[11px] text-brand-arena">{item.phase}</div>
                  <div className="font-medium mt-0.5">{item.label}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
