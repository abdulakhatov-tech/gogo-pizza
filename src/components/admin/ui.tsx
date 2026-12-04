"use client";

import { useEffect, useState } from "react";

export const inputCls =
  "w-full rounded-xl border border-line bg-ink px-3 py-2.5 text-sm text-white placeholder:text-muted/60 outline-none focus:border-brand";

export function Button({ variant = "primary", className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  const v =
    variant === "primary" ? "bg-brand hover:bg-brand-dark text-white"
    : variant === "danger" ? "bg-red-500/15 text-red-300 hover:bg-red-500/25"
    : "bg-card-2 text-white hover:bg-line";
  return <button {...p} className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${v} ${className}`} />;
}

export function Card({ className = "", ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={`rounded-2xl border border-line bg-card p-4 ${className}`} />;
}

/** Brauzerning xunuk standart o'qi o'rniga bir xil chevron ikonli dropdown. */
export function Select({ className = "", children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select {...p} className={`${inputCls} cursor-pointer appearance-none pr-10 ${className}`}>
        {children}
      </select>
      <svg
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"
      >
        <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

export function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">{text}</span>
      {children}
    </label>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex items-center gap-2 text-sm" aria-pressed={checked}>
      <span className={`relative h-6 w-11 rounded-full transition ${checked ? "bg-green-500" : "bg-line"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${checked ? "left-[22px]" : "left-0.5"}`} />
      </span>
      {label}
    </button>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center" onClick={onClose}>
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-card p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-full bg-card-2 px-3 py-1 text-sm" aria-label="Yopish">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ErrorText({ text }: { text?: string }) {
  if (!text) return null;
  return <p className="rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{text}</p>;
}

interface ConfirmOpts {
  title: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

/**
 * Standart `confirm()` o'rniga chiroyli modal.
 * Ishlatish: `const { confirm, confirmUI } = useConfirm();`
 * so'ng `if (!(await confirm({ title: "..." }))) return;` va JSX ichida `{confirmUI}`.
 */
export function useConfirm() {
  const [state, setState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);

  const confirm = (opts: ConfirmOpts) => new Promise<boolean>((resolve) => setState({ ...opts, resolve }));
  const close = (v: boolean) => {
    setState((s) => {
      s?.resolve(v);
      return null;
    });
  };

  const confirmUI = state ? (
    <Modal title={state.title} onClose={() => close(false)}>
      {state.body && <p className="text-sm text-muted">{state.body}</p>}
      <div className="mt-5 flex gap-2">
        <Button variant={state.danger ? "danger" : "primary"} onClick={() => close(true)} className="flex-1">
          {state.confirmLabel ?? "Ha"}
        </Button>
        <Button variant="ghost" onClick={() => close(false)} className="flex-1">
          {state.cancelLabel ?? "Bekor qilish"}
        </Button>
      </div>
    </Modal>
  ) : null;

  return { confirm, confirmUI };
}
