"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/components/admin/api";
import { Button, Card } from "@/components/admin/ui";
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

/** Yangi buyurtma kelganda qisqa signal (brauzer ruxsat bergan bo'lsa) */
function beep() {
  try {
    const ctx = new AudioContext();
    [0, 0.18].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.15);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.16);
    });
  } catch { /* ovoz o'chirilgan */ }
}

export default function OrdersPage() {
  const [scope, setScope] = useState("active");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [sound, setSound] = useState(false);
  const known = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    try {
      const { orders } = await api<{ orders: Order[] }>(`/api/admin/orders?scope=${scope}`);
      const newIds = orders.filter((o) => o.status === "new").map((o) => o._id);
      if (known.current && sound && newIds.some((id) => !known.current!.has(id))) beep();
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
    if (status === "cancelled" && !confirm(`#${o.number} buyurtmani bekor qilasizmi? Mijozga xabar boradi.`)) return;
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

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">
          Buyurtmalar {newCount > 0 && <span className="ml-2 rounded-full bg-brand px-2.5 py-0.5 text-sm">{newCount} yangi</span>}
        </h1>
        <div className="flex items-center gap-2">
          <button onClick={() => { setSound((s) => !s); if (!sound) beep(); }}
            className={`rounded-xl px-3 py-2 text-sm ${sound ? "bg-green-500/15 text-green-300" : "bg-card-2 text-muted"}`}>
            {sound ? "🔔 Ovoz yoqiq" : "🔕 Ovoz o'chiq"}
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

      {error && <p className="mb-4 text-sm text-red-300">{error}</p>}
      {orders === null && <p className="text-muted">Yuklanmoqda...</p>}
      {orders?.length === 0 && (
        <Card className="py-12 text-center text-muted">
          {scope === "active" ? "Hozircha faol buyurtma yo'q ☕" : "Buyurtma topilmadi"}
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {orders?.map((o) => (
          <Card key={o._id} className={`border-2 ${STATUS_STYLE[o.status]}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-extrabold">#{o.number}</span>
                  <span className="text-xs text-muted">{o.source === "web" ? "🌐 Sayt" : "✈️ Telegram"}</span>
                </div>
                <div className="text-xs text-muted">{formatTime(o.createdAt)}</div>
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
        ))}
      </div>
    </div>
  );
}
