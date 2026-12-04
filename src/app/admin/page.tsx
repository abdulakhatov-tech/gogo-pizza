"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/components/admin/api";
import { Button, Card, useConfirm } from "@/components/admin/ui";
import { formatTime, nextStatuses, PAYMENT_LABEL, som, STATUS_LABEL } from "@/lib/format";

interface Order {
  _id: string; number: number; status: string; type: "delivery" | "pickup";
  source?: "telegram" | "web";
  customer: { name: string; phone: string; tgId: number };
  items: { name: string; size: string; price: number; qty: number }[];
  address?: string; location?: { lat: number; lng: number }; comment?: string; payment: string;
  deliveryFee: number; total: number; createdAt: string;
}

const SCOPES = [
  { value: "active", label: "Faol" },
  { value: "today", label: "Bugun" },
  { value: "all", label: "Hammasi" },
];
const ACTION_LABEL: Record<string, string> = {
  accepted: "👨‍🍳 Qabul qilish", ready: "✅ Tayyor", on_way: "🚗 Yo'lga chiqdi", done: "📦 Topshirildi", cancelled: "Bekor",
};
const STATUS_STYLE: Record<string, string> = {
  new: "border-brand bg-brand/10",
  accepted: "border-gold/50",
  ready: "border-green-500/50",
  on_way: "border-sky-500/50",
  done: "border-line opacity-70",
  cancelled: "border-line opacity-50",
};

// Bitta AudioContext'ni qayta ishlatamiz — foydalanuvchi bir marta bosgach "ochiladi"
// va keyin har qanday yangi buyurtmada ishonchli ishlaydi (brauzer avtopley cheklovi).
let audioCtx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx ??= new AC();
    if (audioCtx.state === "suspended") void audioCtx.resume();
    return audioCtx;
  } catch { return null; }
}

/** Yangi buyurtma kelganda brauzer bildirishnomasi (tab orqada bo'lsa ham ko'rinadi). */
function notifyNewOrders(count: number) {
  try {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    // Tab ochiq va ko'rinib turgan bo'lsa ovoz yetarli — ortiqcha bildirishnoma bermaymiz.
    if (document.visibilityState === "visible") return;
    const n = new Notification("🔴 Yangi buyurtma", {
      body: count > 1 ? `${count} ta yangi buyurtma keldi` : "Yangi buyurtma keldi",
      tag: "gg-new-order",
    });
    n.onclick = () => { try { window.focus(); } catch { /* fokus bermasa ham */ } n.close(); };
  } catch { /* qo'llab-quvvatlanmasa, jim o'tkazamiz */ }
}

/** Uch tovushli ohang. repeat — necha marta takrorlanadi (yangi buyurtma = 2). */
function chime(repeat = 1) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [880, 1046.5, 1318.5]; // A5 · C6 · E6
  for (let r = 0; r < repeat; r++) {
    notes.forEach((f, i) => {
      const t = now + r * 0.85 + i * 0.16;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.2);
    });
  }
}

/** Faol buyurtma necha vaqtdan beri kutmoqda — kechikkani sari rangi qizaradi. */
function orderAge(createdAt: string, status: string): { text: string; cls: string } | null {
  if (!["new", "accepted", "ready", "on_way"].includes(status)) return null;
  const mins = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000));
  const human = mins < 60 ? `${mins} daq` : `${Math.floor(mins / 60)} s ${mins % 60} daq`;
  const cls =
    mins >= 15 ? "bg-red-500/20 text-red-300 animate-pulse"
    : mins >= 7 ? "bg-gold/20 text-gold"
    : "bg-card-2 text-muted";
  return { text: `⏱ ${human}`, cls };
}

export default function OrdersPage() {
  const [scope, setScope] = useState("active");
  const [query, setQuery] = useState("");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [sound, setSound] = useState(false);
  const known = useRef<Set<string> | null>(null);
  const { confirm, confirmUI } = useConfirm();

  // Ovoz sozlamasi qayta ochilganda ham saqlanib qoladi
  useEffect(() => {
    try { if (localStorage.getItem("gg_admin_sound") === "1") setSound(true); } catch { /* storage yo'q */ }
  }, []);

  // Telegram xabaridagi "Panelda ochish" havolasidan kelganda (/admin?q=123) shu buyurtmani ko'rsatamiz
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) { setQuery(q); setScope("all"); }
  }, []);

  // Brauzer avtopley cheklovi: birinchi bosish/tugma bosilganda ovozni "ochamiz"
  useEffect(() => {
    const unlock = () => getCtx();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);
  const toggleSound = () =>
    setSound((s) => {
      const next = !s;
      try { localStorage.setItem("gg_admin_sound", next ? "1" : "0"); } catch { /* storage yo'q */ }
      if (next) {
        chime(1);
        // Yoqilganda brauzer bildirishnomasiga ruxsat so'raymiz (foydalanuvchi harakati).
        try {
          if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
        } catch { /* qo'llab-quvvatlanmasa */ }
      }
      return next;
    });

  const load = useCallback(async () => {
    try {
      const { orders } = await api<{ orders: Order[] }>(`/api/admin/orders?scope=${scope}`);
      const newIds = orders.filter((o) => o.status === "new").map((o) => o._id);
      const freshIds = known.current ? newIds.filter((id) => !known.current!.has(id)) : [];
      if (sound && freshIds.length > 0) { chime(2); notifyNewOrders(freshIds.length); }
      known.current = new Set([...(known.current ?? []), ...newIds]);
      setOrders(orders);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [scope, sound]);

  useEffect(() => {
    setOrders(null);
    load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [load]);

  const setStatus = async (o: Order, status: string) => {
    if (status === "cancelled" && !(await confirm({ title: `#${o.number} buyurtmani bekor qilasizmi?`, body: "Mijozga bekor qilingani haqida xabar boradi.", confirmLabel: "Ha, bekor qilish", danger: true }))) return;
    setBusy(o._id);
    try {
      await api(`/api/admin/orders/${o._id}`, { method: "PATCH", json: { status } });
      await load();
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const newCount = orders?.filter((o) => o.status === "new").length ?? 0;

  // Qidiruv: raqam / ism / telefon bo'yicha
  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  const shown = (orders ?? []).filter((o) =>
    !q ||
    String(o.number).includes(q) ||
    o.customer.name.toLowerCase().includes(q) ||
    (digits.length > 0 && o.customer.phone.replace(/\D/g, "").includes(digits)),
  );
  const revenue = shown.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0);

  // Brauzer yorlig'ida yangi buyurtmalar soni — admin boshqa tabda bo'lsa ham ko'radi
  useEffect(() => {
    document.title = newCount > 0 ? `🔴 (${newCount}) Yangi buyurtma` : "Buyurtmalar — GoGo Pizza";
  }, [newCount]);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">
          Buyurtmalar {newCount > 0 && <span className="ml-2 rounded-full bg-brand px-2.5 py-0.5 text-sm">{newCount} yangi</span>}
        </h1>
        <div className="flex items-center gap-2">
          <button onClick={toggleSound}
            className={`rounded-xl px-3 py-2 text-sm ${sound ? "bg-green-500/15 text-green-300" : "bg-card-2 text-muted"}`}>
            {sound ? "🔔 Signal yoqiq" : "🔕 Signal o'chiq"}
          </button>
          <div className="flex rounded-xl bg-card-2 p-1">
            {SCOPES.map((s) => (
              <button key={s.value} onClick={() => setScope(s.value)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${scope === s.value ? "bg-brand" : "text-muted"}`}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Qidiruv + umumiy hisob */}
      {orders !== null && orders.length > 0 && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">🔍</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Raqam, ism yoki telefon bo'yicha qidirish"
              className="w-full rounded-xl border border-line bg-card-2 py-2.5 pl-9 pr-9 text-sm outline-none focus:border-brand"
            />
            {query && (
              <button onClick={() => setQuery("")} aria-label="Tozalash"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-0.5 text-muted hover:bg-card">✕</button>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-4 rounded-xl bg-card-2 px-4 py-2.5 text-sm">
            <span><span className="font-bold">{shown.length}</span> <span className="text-muted">buyurtma</span></span>
            <span className="h-4 w-px bg-line" />
            <span><span className="font-bold text-gold">{som(revenue)}</span></span>
          </div>
        </div>
      )}

      {error && <p className="mb-4 text-sm text-red-300">{error}</p>}
      {orders === null && <p className="text-muted">Yuklanmoqda...</p>}
      {orders?.length === 0 && (
        <Card className="py-12 text-center text-muted">
          {scope === "active" ? "Hozircha faol buyurtma yo'q ☕" : "Buyurtma topilmadi"}
        </Card>
      )}
      {orders !== null && orders.length > 0 && shown.length === 0 && (
        <Card className="py-12 text-center text-muted">🔍 &quot;{query}&quot; bo&apos;yicha hech narsa topilmadi</Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {shown.map((o) => {
          const age = orderAge(o.createdAt, o.status);
          return (
          <Card key={o._id} className={`border-2 ${STATUS_STYLE[o.status]}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-extrabold">#{o.number}</span>
                  <span className="text-xs text-muted">{o.source === "web" ? "🌐 Sayt" : "✈️ Telegram"}</span>
                </div>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="text-xs text-muted">{formatTime(o.createdAt)}</span>
                  {age && <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${age.cls}`}>{age.text}</span>}
                </div>
              </div>
              <span className="rounded-full bg-card-2 px-3 py-1 text-xs font-semibold">{STATUS_LABEL[o.status]}</span>
            </div>

            <div className="mt-3 space-y-1 text-sm">
              <div>👤 {o.customer.name} · <a href={`tel:${o.customer.phone.replace(/\s/g, "")}`} className="text-brand">{o.customer.phone}</a></div>
              <div>
                {o.type === "delivery" ? (
                  <>
                    🚗 {o.address || "xarita bo'yicha"}
                    {o.location && (
                      <>
                        {" · "}
                        <a href={`https://maps.google.com/?q=${o.location.lat},${o.location.lng}`} target="_blank" rel="noopener noreferrer" className="text-brand">
                          📍 Xaritada
                        </a>
                      </>
                    )}
                  </>
                ) : "🏃 Olib ketadi"}
              </div>
              <div>{PAYMENT_LABEL[o.payment]}</div>
              {o.comment && <div className="rounded-lg bg-gold/10 px-2 py-1 text-gold">💬 {o.comment}</div>}
            </div>

            <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
              {o.items.map((i, idx) => (
                <li key={idx} className="flex justify-between gap-2">
                  <span>{i.name}{i.size ? ` (${i.size})` : ""} × {i.qty}</span>
                  <span className="text-muted">{som(i.price * i.qty)}</span>
                </li>
              ))}
              {o.deliveryFee > 0 && (
                <li className="flex justify-between text-muted"><span>Yetkazib berish</span><span>{som(o.deliveryFee)}</span></li>
              )}
              <li className="flex justify-between pt-1 font-bold"><span>Jami</span><span className="text-gold">{som(o.total)}</span></li>
            </ul>

            {nextStatuses(o.status, o.type).length > 0 && (
              <div className="mt-4 flex gap-2">
                {nextStatuses(o.status, o.type).map((s) => (
                  <Button key={s} variant={s === "cancelled" ? "danger" : "primary"} disabled={busy === o._id}
                    onClick={() => setStatus(o, s)} className={s === "cancelled" ? "" : "flex-1"}>
                    {ACTION_LABEL[s]}
                  </Button>
                ))}
              </div>
            )}
          </Card>
          );
        })}
      </div>
      {confirmUI}
    </div>
  );
}
