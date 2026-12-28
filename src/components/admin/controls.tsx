'use client';

import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from 'react';
import type { ActionResult } from '@/lib/admin/actions';
import { buttonClass, dangerButtonClass, inputClass, primaryButtonClass } from './ui';

// Controles del panel que llaman a acciones de servidor. Las acciones llegan ya "atadas"
// a su objetivo desde la página (action.bind(null, id)), así que aquí solo se ejecutan.

const READ_ONLY = 'Tu rol es de solo lectura';

/** Avisa al gestor de avisos del panel (uno solo para toda la página). */
function notify(result: ActionResult) {
  window.dispatchEvent(new CustomEvent<ActionResult>('admin-toast', { detail: result }));
}

/** Pila de avisos del panel, abajo a la derecha. Se monta una vez en el layout. */
export function Toaster() {
  const [items, setItems] = useState<(ActionResult & { id: number })[]>([]);
  useEffect(() => {
    let n = 0;
    const onToast = (e: Event) => {
      const item = { ...(e as CustomEvent<ActionResult>).detail, id: ++n };
      setItems((prev) => [...prev.slice(-2), item]);
      setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== item.id)), 5000);
    };
    window.addEventListener('admin-toast', onToast);
    return () => window.removeEventListener('admin-toast', onToast);
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2">
      {items.map((r) => (
        <p
          key={r.id}
          role={r.ok ? 'status' : 'alert'}
          className={`pointer-events-auto rounded-xl border px-4 py-3 text-sm shadow-2xl ${
            r.ok ? 'border-emerald-500/40 bg-emerald-950/95 text-emerald-100' : 'border-rose-500/40 bg-rose-950/95 text-rose-100'
          }`}
        >
          {r.message}
        </p>
      ))}
    </div>
  );
}

function useAction() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult>, after?: (r: ActionResult) => void) =>
    start(async () => {
      const r = await fn();
      notify(r);
      after?.(r);
    });
  return { pending, run };
}

/** Botón que ejecuta una acción (opcionalmente tras confirmar). */
export function ActionButton({
  action,
  children,
  canEdit,
  variant = 'default',
  confirm,
}: {
  action: () => Promise<ActionResult>;
  children: ReactNode;
  canEdit: boolean;
  variant?: 'default' | 'primary' | 'danger';
  confirm?: string;
}) {
  const { pending, run } = useAction();
  const cls = variant === 'primary' ? primaryButtonClass : variant === 'danger' ? dangerButtonClass : buttonClass;
  return (
    <>
      <button
        type="button"
        disabled={!canEdit || pending}
        title={canEdit ? undefined : READ_ONLY}
        className={cls}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          run(action);
        }}
      >
        {pending ? 'Un momento…' : children}
      </button>
    </>
  );
}

/** Acción peligrosa: abre un diálogo y exige escribir un texto para confirmar. */
export function TypeToConfirm({
  action,
  expected,
  title,
  description,
  buttonLabel,
  canEdit,
  onDone,
}: {
  action: (confirm: string) => Promise<ActionResult>;
  expected: string;
  title: string;
  description: ReactNode;
  buttonLabel: string;
  canEdit: boolean;
  onDone?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const { pending, run } = useAction();
  const id = useId();
  return (
    <>
      <button type="button" disabled={!canEdit} title={canEdit ? undefined : READ_ONLY} className={dangerButtonClass} onClick={() => dialog.current?.showModal()}>
        {buttonLabel}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-t`}
        className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-ink-700 bg-ink-900 p-0 text-ink-100 backdrop:bg-black/70"
        onClose={() => setText('')}
      >
        <form
          method="dialog"
          className="space-y-4 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => action(text),
              (r) => {
                if (!r.ok) return;
                dialog.current?.close();
                if (onDone) window.location.assign(onDone);
              },
            );
          }}
        >
          <h2 id={`${id}-t`} className="text-lg font-semibold">
            {title}
          </h2>
          <div className="text-sm text-ink-300">{description}</div>
          <label className="block text-sm">
            Escribe <code className="rounded bg-ink-800 px-1.5 py-0.5 text-rose-200">{expected}</code> para confirmar
            <input value={text} onChange={(e) => setText(e.target.value)} className={`${inputClass} mt-1.5 font-mono`} autoComplete="off" spellCheck={false} />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className={buttonClass} onClick={() => dialog.current?.close()}>
              Cancelar
            </button>
            <button disabled={pending || text.trim() !== expected} className={dangerButtonClass}>
              {pending ? 'Borrando…' : buttonLabel}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** Selector de rol. */
export function RoleSelect({ action, current, canEdit, disabledReason }: { action: (role: 'user' | 'auditor' | 'admin') => Promise<ActionResult>; current: string; canEdit: boolean; disabledReason?: string }) {
  const { pending, run } = useAction();
  const [value, setValue] = useState(current);
  const blocked = !canEdit || Boolean(disabledReason);
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-xs text-ink-400">
        Rol
        <select value={value} disabled={blocked || pending} onChange={(e) => setValue(e.target.value)} className={`${inputClass} mt-1 w-auto pr-8`} title={disabledReason ?? (canEdit ? undefined : READ_ONLY)}>
          <option value="user">Usuario</option>
          <option value="auditor">Auditor (solo lectura)</option>
          <option value="admin">Administrador</option>
        </select>
      </label>
      <button type="button" disabled={blocked || pending || value === current} className={buttonClass} onClick={() => run(() => action(value as 'user' | 'auditor' | 'admin'))}>
        {pending ? 'Guardando…' : 'Cambiar rol'}
      </button>
      {disabledReason && <p className="w-full text-xs text-ink-400">{disabledReason}</p>}
    </div>
  );
}

/** Bloquear (con motivo) o desbloquear. */
export function BlockControl({ action, blocked, reason, canEdit, disabledReason }: { action: (blocked: boolean, reason: string) => Promise<ActionResult>; blocked: boolean; reason: string | null; canEdit: boolean; disabledReason?: string }) {
  const { pending, run } = useAction();
  const [why, setWhy] = useState('');
  const off = !canEdit || Boolean(disabledReason);
  if (blocked) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-rose-200">Cuenta bloqueada{reason ? `: «${reason}»` : '.'}</p>
        <button type="button" disabled={off || pending} className={buttonClass} onClick={() => run(() => action(false, ''))}>
          {pending ? 'Un momento…' : 'Desbloquear'}
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="min-w-0 flex-1 text-xs text-ink-400">
        Motivo (lo verá el usuario)
        <input value={why} onChange={(e) => setWhy(e.target.value)} maxLength={300} disabled={off} placeholder="Por ejemplo: uso abusivo del cupo" className={`${inputClass} mt-1`} />
      </label>
      <button
        type="button"
        disabled={off || pending}
        title={disabledReason ?? (canEdit ? undefined : READ_ONLY)}
        className={dangerButtonClass}
        onClick={() => window.confirm('¿Bloquear esta cuenta? No podrá iniciar sesión ni crear podcasts.') && run(() => action(true, why))}
      >
        {pending ? 'Un momento…' : 'Bloquear'}
      </button>
      {disabledReason && <p className="w-full text-xs text-ink-400">{disabledReason}</p>}
    </div>
  );
}

/** Cupo propio de un usuario (vacío = el general). */
export function QuotaForm({
  action,
  episodes,
  chat,
  defaults,
  canEdit,
}: {
  action: (episodes: number | null, chat: number | null) => Promise<ActionResult>;
  episodes: number | null;
  chat: number | null;
  defaults: { episodes: number; chat: number };
  canEdit: boolean;
}) {
  const { pending, run } = useAction();
  const [ep, setEp] = useState(episodes === null ? '' : String(episodes));
  const [ch, setCh] = useState(chat === null ? '' : String(chat));
  const parse = (v: string) => (v.trim() === '' ? null : Math.max(0, Math.floor(Number(v))));
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => action(parse(ep), parse(ch)));
      }}
    >
      <label className="text-xs text-ink-400">
        Podcasts al día
        <input type="number" min={0} max={1000} value={ep} onChange={(e) => setEp(e.target.value)} placeholder={`${defaults.episodes} (general)`} disabled={!canEdit} className={`${inputClass} mt-1 w-36`} />
      </label>
      <label className="text-xs text-ink-400">
        Preguntas al día
        <input type="number" min={0} max={10000} value={ch} onChange={(e) => setCh(e.target.value)} placeholder={`${defaults.chat} (general)`} disabled={!canEdit} className={`${inputClass} mt-1 w-36`} />
      </label>
      <button disabled={!canEdit || pending} title={canEdit ? undefined : READ_ONLY} className={buttonClass}>
        {pending ? 'Guardando…' : 'Guardar cupo'}
      </button>
    </form>
  );
}

/** Nota interna sobre un usuario (solo la ve el equipo). */
export function NoteForm({ action, note, canEdit }: { action: (note: string) => Promise<ActionResult>; note: string | null; canEdit: boolean }) {
  const { pending, run } = useAction();
  const [text, setText] = useState(note ?? '');
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => action(text));
      }}
    >
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1000} disabled={!canEdit} placeholder="Notas internas: solo las ve el equipo." className={`${inputClass} resize-y`} />
      <div className="flex items-center justify-between">
        <span className="text-xs text-ink-400">{text.length}/1000</span>
        <button disabled={!canEdit || pending || text === (note ?? '')} title={canEdit ? undefined : READ_ONLY} className={buttonClass}>
          {pending ? 'Guardando…' : 'Guardar nota'}
        </button>
      </div>
    </form>
  );
}
