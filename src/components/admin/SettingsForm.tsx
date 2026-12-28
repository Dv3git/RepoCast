'use client';

import { useState, useTransition, type ReactNode } from 'react';
import type { ActionResult } from '@/lib/admin/actions';
import { formatUsd, tokenCost, ttsCost } from '@/lib/costs';
import { CLAUDE_MODELS, CLAUDE_MODEL_IDS, type AppSettings, type ClaudeModel } from '@/lib/settings-schema';
import { DURATIONS, LANGUAGES, STYLES, type Duration, type Language, type Style } from '@/lib/types';
import { buttonClass, inputClass, primaryButtonClass } from './ui';

// Consumo típico medido de un episodio de 3 minutos (README, sección de costes).
const TYPICAL = {
  analysis: { input: 85_000, output: 3_000, cacheRead: 0, cacheWrite: 0 },
  script: { input: 6_000, output: 2_500, cacheRead: 0, cacheWrite: 0 },
  extras: { input: 90_000, output: 2_000, cacheRead: 0, cacheWrite: 0 },
  audioSeconds: 180,
};

function estimate(model: ClaudeModel, pricing: AppSettings['pricing']) {
  const claude = [TYPICAL.analysis, TYPICAL.script, TYPICAL.extras].reduce((s, t) => s + tokenCost({ ...t, model }, pricing), 0);
  return claude + ttsCost(TYPICAL.audioSeconds, pricing);
}

function Block({ id, title, description, children }: { id: string; title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="card scroll-mt-20 p-5">
      <h2 className="font-semibold">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-ink-400">{description}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="text-sm font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-ink-400">{hint}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className="h-6 w-11 rounded-full bg-ink-700 transition peer-checked:bg-brand-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400" />
        <span className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

function NumberField({ label, value, onChange, min = 0, max, step = 1, suffix, hint }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; suffix?: string; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      {hint && <span className="block text-xs text-ink-400">{hint}</span>}
      <span className="mt-1.5 flex items-center gap-2">
        <input
          type="number"
          value={Number.isFinite(value) ? value : ''}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
          className={`${inputClass} w-32 tabular-nums`}
        />
        {suffix && <span className="text-xs text-ink-400">{suffix}</span>}
      </span>
    </label>
  );
}

function Checks<T extends string>({ legend, all, value, label, onChange }: { legend: string; all: T[]; value: T[]; label: (v: T) => string; onChange: (v: T[]) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {all.map((v) => {
          const on = value.includes(v);
          return (
            <label key={v} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm transition focus-within:ring-2 focus-within:ring-brand-400 ${on ? 'border-brand-500 bg-brand-500/15' : 'border-ink-700 text-ink-300'}`}>
              <input type="checkbox" className="sr-only" checked={on} onChange={() => onChange(on ? value.filter((x) => x !== v) : all.filter((x) => x === v || value.includes(x)))} />
              {on ? '✓ ' : ''}
              {label(v)}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function SettingsForm({
  initial,
  canEdit,
  save,
  reset,
}: {
  initial: AppSettings;
  canEdit: boolean;
  save: (s: AppSettings) => Promise<ActionResult>;
  reset: () => Promise<ActionResult>;
}) {
  const [s, setS] = useState(initial);
  const [base, setBase] = useState(initial);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const dirty = JSON.stringify(s) !== JSON.stringify(base);

  const set = <K extends keyof AppSettings>(key: K, patch: Partial<AppSettings[K]>) => setS((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  const setPrice = (model: string, field: 'input' | 'output' | 'cacheRead' | 'cacheWrite', v: number) =>
    setS((prev) => ({ ...prev, pricing: { ...prev.pricing, models: { ...prev.pricing.models, [model]: { ...prev.pricing.models[model], [field]: v } } } }));

  const onSave = () =>
    start(async () => {
      const r = await save(s);
      setResult(r);
      if (r.ok) setBase(s);
    });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
      className="space-y-6 pb-24"
    >
      <fieldset disabled={!canEdit || pending} className="min-w-0 space-y-6">
        <Block id="acceso" title="Acceso" description="Interruptores generales. Los podcasts ya generados se pueden escuchar siempre.">
          <Toggle label="Registro de cuentas nuevas" hint="Si se cierra, solo pueden entrar las cuentas que ya existen (la demo incluida)." checked={s.access.registrationOpen} onChange={(v) => set('access', { registrationOpen: v })} />
          <Toggle label="Creación de podcasts nuevos" hint="Desactívalo para hacer mantenimiento o si algo va mal con las APIs." checked={s.access.generationEnabled} onChange={(v) => set('access', { generationEnabled: v })} />
          {!s.access.generationEnabled && (
            <label className="block text-sm">
              <span className="font-medium">Mensaje para los usuarios</span>
              <textarea value={s.access.maintenanceMessage} onChange={(e) => set('access', { maintenanceMessage: e.target.value })} maxLength={300} rows={2} placeholder="Estamos haciendo mejoras. Vuelve en un rato." className={`${inputClass} mt-1.5`} />
            </label>
          )}
          <Toggle label="Chat con el repositorio" hint="Cada pregunta gasta tokens de Claude." checked={s.access.chatEnabled} onChange={(v) => set('access', { chatEnabled: v })} />
        </Block>

        <Block id="aviso" title="Aviso en la web" description="Una franja arriba de todas las páginas públicas.">
          <Toggle label="Mostrar aviso" checked={s.banner.enabled} onChange={(v) => set('banner', { enabled: v })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
            <label className="block text-sm">
              <span className="font-medium">Texto</span>
              <input value={s.banner.text} onChange={(e) => set('banner', { text: e.target.value })} maxLength={240} placeholder="Ej.: Esta tarde habrá cortes por mantenimiento." className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Tono</span>
              <select value={s.banner.tone} onChange={(e) => set('banner', { tone: e.target.value as AppSettings['banner']['tone'] })} className={`${inputClass} mt-1.5`}>
                <option value="info">Información</option>
                <option value="warning">Aviso</option>
                <option value="success">Buena noticia</option>
              </select>
            </label>
          </div>
          {s.banner.enabled && s.banner.text && (
            <div>
              <p className="mb-1 text-xs text-ink-400">Vista previa</p>
              <div
                className={`rounded-lg border px-4 py-2.5 text-center text-sm ${
                  s.banner.tone === 'warning' ? 'border-amber-500/30 bg-amber-500/10 text-amber-100' : s.banner.tone === 'success' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100' : 'border-sky-500/30 bg-sky-500/10 text-sky-100'
                }`}
              >
                {s.banner.text}
              </div>
            </div>
          )}
        </Block>

        <Block id="limites" title="Límites diarios" description="Protegen el saldo de las APIs. Se reinician a medianoche (hora de Madrid). Cada usuario puede tener uno propio desde su ficha.">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <NumberField label="Podcasts por usuario" value={s.limits.episodesPerUserPerDay} max={1000} onChange={(v) => set('limits', { episodesPerUserPerDay: v })} />
            <NumberField label="Preguntas al chat por usuario" value={s.limits.chatPerUserPerDay} max={10000} onChange={(v) => set('limits', { chatPerUserPerDay: v })} />
            <NumberField label="Podcasts en total" hint="Entre todos los usuarios" value={s.limits.episodesGlobalPerDay} max={100000} onChange={(v) => set('limits', { episodesGlobalPerDay: v })} />
          </div>
        </Block>

        <Block id="modelo" title="Modelo de IA" description="Claude analiza el código, escribe el guion, los capítulos y el diagrama, y responde en el chat. El cambio se aplica a los pasos que empiecen a partir de ahora.">
          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            {CLAUDE_MODEL_IDS.map((id) => (
              <label key={id} className={`cursor-pointer rounded-xl border p-4 transition focus-within:ring-2 focus-within:ring-brand-400 ${s.ai.claudeModel === id ? 'border-brand-500 bg-brand-500/10' : 'border-ink-700 hover:border-ink-600'}`}>
                <input type="radio" name="model" className="sr-only" checked={s.ai.claudeModel === id} onChange={() => set('ai', { claudeModel: id })} />
                <p className="text-sm font-medium">{CLAUDE_MODELS[id].label}</p>
                <p className="mt-0.5 text-xs text-ink-400">{CLAUDE_MODELS[id].hint}</p>
                <p className="mt-2 text-xs text-ink-300">≈ {formatUsd(estimate(id, s.pricing))} por repositorio nuevo</p>
              </label>
            ))}
          </div>
        </Block>

        <Block id="opciones" title="Opciones al crear un podcast" description="Lo que se ofrece en el formulario. Lo desactivado tampoco se acepta si alguien llama a la API directamente.">
          <Checks legend="Idiomas" all={Object.keys(LANGUAGES) as Language[]} value={s.options.languages} label={(v) => LANGUAGES[v]} onChange={(v) => set('options', { languages: v })} />
          <Checks legend="Duraciones" all={Object.keys(DURATIONS) as Duration[]} value={s.options.durations} label={(v) => DURATIONS[v].label} onChange={(v) => set('options', { durations: v })} />
          <Checks legend="Estilos" all={Object.keys(STYLES) as Style[]} value={s.options.styles} label={(v) => STYLES[v].label} onChange={(v) => set('options', { styles: v })} />
          <Toggle label="Podcasts de novedades entre versiones" checked={s.options.changesEnabled} onChange={(v) => set('options', { changesEnabled: v })} />
        </Block>

        <Block id="presupuesto" title="Presupuesto mensual" description="Gasto estimado en Claude y Gemini. Pon 0 para no tener presupuesto.">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <NumberField label="Presupuesto" value={s.budget.monthlyUsd} step={0.5} max={100000} suffix="dólares al mes" onChange={(v) => set('budget', { monthlyUsd: v })} />
            <NumberField label="Avisar al llegar al" value={s.budget.alertPercent} min={1} max={100} suffix="%" onChange={(v) => set('budget', { alertPercent: v })} />
          </div>
          <Toggle label="Pausar los podcasts nuevos al agotarlo" hint="El chat y la escucha siguen funcionando. Se reanuda solo el mes siguiente o al subir el presupuesto." checked={s.budget.hardStop} onChange={(v) => set('budget', { hardStop: v })} />
        </Block>

        <Block id="tarifas" title="Tarifas" description="Dólares por millón de tokens (precios públicos de Anthropic) y por minuto de audio de Gemini. Solo afectan a las estimaciones del panel.">
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="text-left text-xs text-ink-400">
                  <th className="py-2 font-medium">Modelo</th>
                  <th className="py-2 font-medium">Entrada</th>
                  <th className="py-2 font-medium">Salida</th>
                  <th className="py-2 font-medium">Leer caché</th>
                  <th className="py-2 font-medium">Escribir caché</th>
                </tr>
              </thead>
              <tbody>
                {CLAUDE_MODEL_IDS.map((id) => (
                  <tr key={id} className="border-t border-ink-800">
                    <td className="py-2 pr-3 text-xs">{CLAUDE_MODELS[id].label}</td>
                    {(['input', 'output', 'cacheRead', 'cacheWrite'] as const).map((f) => (
                      <td key={f} className="py-2 pr-2">
                        <input
                          type="number"
                          step="0.001"
                          min={0}
                          aria-label={`${CLAUDE_MODELS[id].label}: ${f}`}
                          value={s.pricing.models[id]?.[f] ?? 0}
                          onChange={(e) => setPrice(id, f, Number(e.target.value))}
                          className={`${inputClass} w-24 tabular-nums`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <NumberField label="Voces (Gemini TTS)" value={s.pricing.ttsPerMinute} step={0.001} suffix="dólares por minuto de audio" onChange={(v) => set('pricing', { ttsPerMinute: v })} />
          <p className="text-xs text-ink-400">Haiku 5.5 cobra el doble y más por encima de 100.000 tokens de prompt; el panel ya lo tiene en cuenta.</p>
        </Block>
      </fieldset>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-700 bg-ink-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <p aria-live="polite" className={`text-sm ${result ? (result.ok ? 'text-emerald-300' : 'text-rose-300') : dirty ? 'text-amber-300' : 'text-ink-400'}`}>
            {!canEdit ? 'Modo lectura: no puedes cambiar la configuración.' : result && !dirty ? result.message : dirty ? 'Hay cambios sin guardar.' : 'Todo guardado.'}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!canEdit || pending}
              className={buttonClass}
              onClick={() => {
                if (!window.confirm('¿Volver a la configuración de fábrica? Se pierden todos los ajustes.')) return;
                start(async () => {
                  const r = await reset();
                  setResult(r);
                  if (r.ok) window.location.reload();
                });
              }}
            >
              Valores de fábrica
            </button>
            <button type="button" disabled={!dirty || pending} className={buttonClass} onClick={() => setS(base)}>
              Descartar
            </button>
            <button disabled={!canEdit || !dirty || pending} className={primaryButtonClass}>
              {pending ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
