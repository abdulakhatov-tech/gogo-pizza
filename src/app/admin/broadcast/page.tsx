"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/components/admin/api";
import { Button, Card, ErrorText, Label, useConfirm } from "@/components/admin/ui";
import { som } from "@/lib/format";

interface DiscountedItem {
  name: string;
  price: number;
  newPrice: number;
  discountPercent: number;
}
interface Brief {
  id: string;
  message: string;
  total: number;
  sent: number;
  failed: number;
  blocked: number;
  status: "sending" | "done" | "cancelled";
  createdAt: string;
}
interface Info {
  recipients: number;
  discounted: DiscountedItem[];
  suggested: string;
  active: Brief | null;
  last: Brief | null;
}
interface Progress {
  id: string;
  total: number;
  sent: number;
  failed: number;
  blocked: number;
  processed: number;
  done: boolean;
  status: "sending" | "done" | "cancelled";
}

export default function BroadcastPage() {
  const [info, setInfo] = useState<Info | null>(null);
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const runningRef = useRef(false);
  const { confirm, confirmUI } = useConfirm();

  const load = async () => {
    try {
      const d = await api<Info>("/api/admin/broadcast");
      setInfo(d);
      setMessage((m) => m || d.active?.message || d.suggested);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useEffect(() => {
    load();
  }, []);

  // Har bir partiyani navbatma-navbat yuboradi (brauzer tugaguncha boshqaradi)
  const runLoop = async (id: string) => {
    setRunning(true);
    runningRef.current = true;
    setError("");
    try {
      // xavfsizlik uchun chegara: 1000 partiya = 25 000 xabar
      for (let i = 0; i < 1000; i++) {
        if (!runningRef.current) break;
        const p = await api<Progress>(`/api/admin/broadcast/${id}/process`, { method: "POST" });
        setProgress(p);
        if (p.done) break;
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(false);
      runningRef.current = false;
      load();
    }
  };

  const start = async () => {
    if (!info) return;
    setError("");
    if (!message.trim()) return setError("Xabar matnini kiriting");
    if (!(await confirm({ title: `${info.recipients} ta mijozga xabar yuborilsinmi?`, body: "Xabar darhol jo'natiladi — buni ortga qaytarib bo'lmaydi.", confirmLabel: "Ha, yuborish" }))) return;
    try {
      const { id, total } = await api<{ id: string; total: number }>("/api/admin/broadcast", { method: "POST", json: { message } });
      setProgress({ id, total, sent: 0, failed: 0, blocked: 0, processed: 0, done: false, status: "sending" });
      runLoop(id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const resume = () => {
    if (info?.active) runLoop(info.active.id);
  };
  const stop = () => {
    runningRef.current = false;
  };

  if (!info) return <p className="text-muted">{error || "Yuklanmoqda..."}</p>;

  const pct = progress && progress.total ? Math.round((progress.processed / progress.total) * 100) : 0;
  const busy = running || (!!progress && !progress.done && progress.status === "sending");

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">📣 Chegirma e&apos;loni</h1>
      <p className="text-sm text-muted">
        Botdan foydalangan mijozlarga chegirmalar haqida xabar yuboring. Voz kechgan mijozlarga yuborilmaydi.
      </p>

      {info.active && !running && (
        <Card className="space-y-2 border-gold/40 bg-gold/5">
          <div className="font-bold text-gold">⏳ Tugamagan e&apos;lon bor</div>
          <div className="text-sm text-muted">
            {info.active.sent + info.active.failed + info.active.blocked} / {info.active.total} yuborilgan. Davom ettiring.
          </div>
          <Button onClick={resume}>Davom ettirish</Button>
        </Card>
      )}

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">Xabar matni</h2>
          <span className="rounded-full bg-card-2 px-3 py-1 text-xs font-semibold text-muted">
            👥 {info.recipients} ta qabul qiluvchi
          </span>
        </div>
        <Label text="Mijozlarga boradigan matn (tahrirlasa bo'ladi)">
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={8}
            disabled={busy}
            className="w-full resize-y rounded-xl border border-line bg-ink px-3 py-2.5 text-sm text-white outline-none focus:border-brand disabled:opacity-60"
          />
        </Label>
        <button
          type="button"
          onClick={() => setMessage(info.suggested)}
          disabled={busy}
          className="text-xs font-semibold text-brand hover:underline disabled:opacity-50"
        >
          ↺ Tavsiya etilgan matnni qaytarish
        </button>
        <p className="text-xs text-muted">
          Har bir xabarga «🍕 Buyurtma berish» va «🔕 Bunday xabarlar kerak emas» tugmalari avtomatik qo&apos;shiladi.
        </p>
      </Card>

      {!!info.discounted.length && (
        <Card className="space-y-2">
          <h2 className="font-bold">Hozirgi chegirmalar</h2>
          <ul className="space-y-1 text-sm">
            {info.discounted.map((d) => (
              <li key={d.name} className="flex items-center justify-between gap-2">
                <span>{d.name}</span>
                <span className="text-muted">
                  <span className="mr-2 rounded bg-red-500/15 px-1.5 py-0.5 text-xs font-bold text-red-300">−{d.discountPercent}%</span>
                  <span className="line-through">{som(d.price)}</span> <span className="font-semibold text-gold">{som(d.newPrice)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {!info.discounted.length && (
        <Card className="text-sm text-muted">
          Hozir birorta mahsulotga chegirma qo&apos;yilmagan. Avval «Menyu» bo&apos;limida mahsulotga chegirma bersangiz, matn
          avtomatik to&apos;ladi. Baribir istalgan matnni yuborishingiz mumkin.
        </Card>
      )}

      {progress && (
        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold">{progress.done ? "✅ Yuborildi" : "⏳ Yuborilmoqda..."}</span>
            <span className="text-sm text-muted">{progress.processed} / {progress.total}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-card-2">
            <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} />
          </div>
          <div className="flex flex-wrap gap-3 text-sm">
            <span className="text-green-300">✅ {progress.sent} yuborildi</span>
            {progress.blocked > 0 && <span className="text-muted">🚫 {progress.blocked} bloklangan</span>}
            {progress.failed > 0 && <span className="text-red-300">⚠️ {progress.failed} xato</span>}
          </div>
        </Card>
      )}

      <ErrorText text={error} />

      <div className="flex gap-2">
        {busy ? (
          <Button variant="ghost" onClick={stop}>⏸ To&apos;xtatish</Button>
        ) : (
          <Button onClick={start} disabled={info.recipients === 0}>📣 E&apos;lon qilish</Button>
        )}
      </div>

      {info.last && (
        <p className="text-xs text-muted">
          Oxirgi e&apos;lon: {new Date(info.last.createdAt).toLocaleString("ru-RU")} — {info.last.sent} yuborildi
          {info.last.blocked ? `, ${info.last.blocked} bloklangan` : ""}
          {info.last.failed ? `, ${info.last.failed} xato` : ""}.
        </p>
      )}
      {confirmUI}
    </div>
  );
}
