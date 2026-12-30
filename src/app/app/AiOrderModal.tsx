"use client";

import { useState } from "react";
import { aiOrder, type OrderDraft } from "@/lib/api-client";
import { som } from "@/lib/format";

const EXAMPLES = [
  "2 ta katta pepperoni, Zafarobodga yetkazib bering",
  "bitta margarita o'zim olib ketaman",
  "3 ta kola 1 litrlik",
];

const TYPE_LABEL: Record<string, string> = { delivery: "Yetkazib berish", pickup: "Olib ketish" };

export default function AiOrderModal({
  open,
  onClose,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  onApply: (draft: OrderDraft) => void;
}) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<OrderDraft | null>(null);

  if (!open) return null;

  const reset = () => { setDraft(null); setError(""); };
  const close = () => { setText(""); reset(); onClose(); };

  const run = async () => {
    if (!text.trim() || loading) return;
    setLoading(true);
    setError("");
    setDraft(null);
    try {
      setDraft(await aiOrder(text));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Xatolik yuz berdi");
    } finally {
      setLoading(false);
    }
  };

  const draftTotal = draft?.items.reduce((s, i) => s + i.price * i.qty, 0) ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" onClick={close}>
      <div
        className="animate-fade w-full max-w-lg rounded-t-3xl border border-line bg-ink p-5 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="AI bilan buyurtma"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-white">✨ AI bilan buyurtma</h2>
          <button onClick={close} aria-label="Yopish" className="flex h-8 w-8 items-center justify-center rounded-full bg-card text-muted transition hover:text-white">✕</button>
        </div>

        <p className="mb-3 text-sm text-muted">{"Nima xohlayotganingizni oddiy so'z bilan yozing — tizim menyuga solishtirib buyurtma tayyorlaydi."}</p>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Masalan: 2 ta katta pepperoni, Zafarobodga yetkazib bering"
          rows={3}
          className="w-full resize-none rounded-2xl border border-line bg-card p-3 text-sm text-white placeholder:text-muted outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/25"
        />

        {!draft && (
          <div className="mt-2 flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <button key={ex} onClick={() => { setText(ex); reset(); }} className="rounded-full border border-line bg-card px-3 py-1 text-xs text-white/70 transition hover:border-brand/40">
                {ex}
              </button>
            ))}
          </div>
        )}

        <button
          onClick={run}
          disabled={loading || !text.trim()}
          className="mt-3 w-full rounded-2xl bg-brand py-3 text-sm font-bold text-white transition enabled:hover:bg-brand-dark disabled:opacity-50"
        >
          {loading ? "Tushunyapti…" : "Tushun"}
        </button>

        {error && <p className="mt-3 rounded-xl bg-red-500/10 p-3 text-sm text-red-400">{error}</p>}

        {draft && (
          <div className="mt-4 rounded-2xl border border-line bg-card p-3">
            {draft.items.length > 0 ? (
              <>
                <ul className="divide-y divide-line/60">
                  {draft.items.map((i, idx) => (
                    <li key={idx} className="flex items-center justify-between py-2 text-sm text-white">
                      <span>{i.qty} × {i.name}{i.size ? ` (${i.size})` : ""}</span>
                      <span className="text-muted">{som(i.price * i.qty)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex items-center justify-between border-t border-line/60 pt-2 text-sm font-bold text-white">
                  <span>Jami (taxminiy)</span><span>{som(draftTotal)}</span>
                </div>
                {draft.type && <p className="mt-2 text-xs text-muted">Usul: {TYPE_LABEL[draft.type]}</p>}
                {draft.address && <p className="text-xs text-muted">Manzil: {draft.address}</p>}
              </>
            ) : (
              <p className="text-sm text-muted">{"Menyudan mos mahsulot topilmadi. Boshqacha yozib ko'ring."}</p>
            )}

            {draft.unmatched.length > 0 && (
              <p className="mt-2 rounded-xl bg-gold/10 p-2 text-xs text-gold">
                Tushunilmadi: {draft.unmatched.join(", ")}
              </p>
            )}

            <div className="mt-3 flex gap-2">
              <button onClick={reset} className="flex-1 rounded-2xl border border-line py-2.5 text-sm font-semibold text-white/80 transition hover:border-white/40">
                Qayta yozish
              </button>
              {draft.items.length > 0 && (
                <button
                  onClick={() => { onApply(draft); close(); }}
                  className="flex-[2] rounded-2xl bg-brand py-2.5 text-sm font-bold text-white transition hover:bg-brand-dark"
                >
                  {"Savatga qo'shish"}
                </button>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] text-muted">{"Qo'shgandan so'ng savatda tekshirib, tahrirlashingiz mumkin."}</p>
          </div>
        )}
      </div>
    </div>
  );
}
