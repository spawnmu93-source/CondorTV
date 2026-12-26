import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  HardDrive,
  RefreshCw,
  Server,
  Wifi,
} from 'lucide-react';
import { HealthResponseSchema } from '@condortv/shared';
import { getApiBaseUrl, setApiBaseUrlOverride } from '../api/client';
import { Navbar } from '../components/Navbar';

const TAILSCALE_URL = 'https://msys-masterrace.tail57dc7f.ts.net';
const LOCAL_URL = 'http://localhost:4000';

async function checkHealth(baseUrl: string) {
  const cleanBase = baseUrl.trim().replace(/\/$/, '');
  const startedAt = performance.now();
  const response = await fetch(`${cleanBase}/api/health`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText}`);
  }
  const data = HealthResponseSchema.parse(await response.json());
  return { data, latencyMs: Math.round(performance.now() - startedAt) };
}

export function DiagnosticsPage() {
  const [apiUrl, setApiUrl] = useState(getApiBaseUrl);
  const [inputUrl, setInputUrl] = useState(getApiBaseUrl);

  const healthQuery = useQuery({
    queryKey: ['api-health', apiUrl],
    queryFn: () => checkHealth(apiUrl),
    retry: false,
    refetchOnWindowFocus: false,
  });

  const applyUrl = (url: string) => {
    const clean = url.trim().replace(/\/$/, '');
    if (!clean) return;
    setInputUrl(clean);
    setApiUrl(clean);
    setApiBaseUrlOverride(clean);
  };

  return (
    <div className="min-h-screen bg-brand-negro text-brand-blanco">
      <Navbar />
      <main className="max-w-5xl mx-auto px-6 py-10 space-y-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-brand-arena">
            Diagnóstico de Red
          </p>
          <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold mt-1">
            Conexión Vercel <span className="text-brand-arena">→</span> Tailscale Serve
          </h1>
        </div>

        <section className="p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/50 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Wifi className="w-4 h-4 text-brand-arena" />
              Endpoint del Backend
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => applyUrl(TAILSCALE_URL)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                  apiUrl === TAILSCALE_URL
                    ? 'bg-brand-arena text-brand-negro border-brand-arena font-semibold'
                    : 'bg-brand-negro-surface text-brand-gris-light border-brand-azul/50'
                }`}
              >
                Tailscale HTTPS
              </button>
              <button
                type="button"
                onClick={() => applyUrl(LOCAL_URL)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                  apiUrl === LOCAL_URL
                    ? 'bg-brand-arena text-brand-negro border-brand-arena font-semibold'
                    : 'bg-brand-negro-surface text-brand-gris-light border-brand-azul/50'
                }`}
              >
                Localhost :4000
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyUrl(inputUrl);
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <input
              type="url"
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              className="flex-1 px-4 py-2.5 rounded-xl bg-brand-negro-surface border border-brand-azul/60 text-sm font-mono text-brand-blanco focus:outline-none focus:border-brand-arena"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-arena to-brand-arena-dark text-brand-negro font-semibold text-sm cursor-pointer flex items-center justify-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${healthQuery.isFetching ? 'animate-spin' : ''}`} />
              Probar Conexión
            </button>
          </form>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/50 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-brand-gris-light">
              <span>ESTADO API</span>
              <Server className="w-4 h-4 text-brand-arena" />
            </div>
            {healthQuery.isSuccess ? (
              <div className="text-lg font-bold text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                ONLINE ({healthQuery.data.latencyMs} ms)
              </div>
            ) : healthQuery.isFetching ? (
              <div className="text-sm font-mono text-brand-arena-light">Conectando...</div>
            ) : (
              <div className="text-sm font-bold text-amber-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Sin respuesta
              </div>
            )}
          </div>

          <div className="p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/50 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-brand-gris-light">
              <span>BASE DE DATOS</span>
              <Database className="w-4 h-4 text-brand-arena" />
            </div>
            <div className="text-lg font-bold">
              {healthQuery.isSuccess
                ? `SQLite (${healthQuery.data.data.database.journalMode.toUpperCase()})`
                : '—'}
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-brand-negro-card border border-brand-azul/50 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono text-brand-gris-light">
              <span>MOTOR MULTIMEDIA</span>
              <HardDrive className="w-4 h-4 text-brand-arena" />
            </div>
            <div className="text-lg font-bold">
              {healthQuery.isSuccess
                ? `FFprobe ${healthQuery.data.data.environment.ffmpegAvailable ? 'Detectado' : 'Ausente'}`
                : '—'}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
