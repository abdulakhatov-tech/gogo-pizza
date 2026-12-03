"use client";

import { useEffect, useState } from "react";
import { api } from "@/components/admin/api";
import { Card } from "@/components/admin/ui";
import { PAYMENT_LABEL, som } from "@/lib/format";
import type { Stats } from "@/lib/stats";

const RANGES = [
  { days: 1, label: "Bugun" },
  { days: 7, label: "7 kun" },
  { days: 30, label: "30 kun" },
];

export default function StatsPage() {
  const [days, setDays] = useState(1);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setStats(null);
    api<Stats>(`/api/admin/stats?days=${days}`).then(setStats).catch((e) => setError(e.message));
  }, [days]);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Statistika</h1>
        <div className="flex rounded-xl bg-card-2 p-1">
          {RANGES.map((r) => (
            <button key={r.days} onClick={() => setDays(r.days)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${days === r.days ? "bg-brand" : "text-muted"}`}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="text-red-300">{error}</p>}
      {!stats ? (
        <p className="text-muted">Yuklanmoqda...</p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label="Tushum" value={som(stats.revenue)} />
            <Tile label="Buyurtmalar" value={`${stats.count} ta`} />
            <Tile label="O'rtacha chek" value={som(stats.avgCheck)} />
            <Tile label="Bekor qilingan" value={`${stats.cancelled} ta`} />
          </div>

          {stats.days > 1 && <DailyChart data={stats.daily} days={stats.days} />}

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <h2 className="mb-3 font-bold">🏆 Eng ko&apos;p sotilgan</h2>
              {stats.top.length === 0 ? <p className="text-sm text-muted">Ma&apos;lumot yo&apos;q</p> : (
                <table className="w-full text-sm">
                  <tbody>
                    {stats.top.map((t, i) => (
                      <tr key={t.name} className="border-t border-line first:border-0">
                        <td className="py-2 pr-2 text-muted">{i + 1}</td>
                        <td className="py-2">{t.name}</td>
                        <td className="py-2 text-right tabular-nums">{t.qty} ta</td>
                        <td className="py-2 pl-3 text-right tabular-nums text-muted">{som(t.sum)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
            <Card>
              <h2 className="mb-3 font-bold">💰 To&apos;lov va olish turi</h2>
              <Breakdown rows={stats.byPayment.map((p) => ({ label: PAYMENT_LABEL[p.method] ?? p.method, count: p.count, sum: p.sum }))} total={stats.revenue} />
              <div className="my-3 border-t border-line" />
              <Breakdown rows={stats.byType.map((t) => ({ label: t.type === "delivery" ? "🚗 Yetkazib berish" : "🏃 Olib ketish", count: t.count, sum: t.sum }))} total={stats.revenue} />
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <div className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 text-xl font-extrabold tabular-nums md:text-2xl">{value}</div>
    </Card>
  );
}

function Breakdown({ rows, total }: { rows: { label: string; count: number; sum: number }[]; total: number }) {
  if (!rows.length) return <p className="text-sm text-muted">Ma&apos;lumot yo&apos;q</p>;
  return (
    <div className="space-y-3">
      {rows.map((r) => {
        const pct = total ? Math.round((r.sum / total) * 100) : 0;
        return (
          <div key={r.label} className="text-sm">
            <div className="flex justify-between">
              <span>{r.label} <span className="text-muted">· {r.count} ta</span></span>
              <span className="tabular-nums">{som(r.sum)} <span className="text-muted">({pct}%)</span></span>
            </div>
            <div className="mt-1 h-1.5 rounded-full bg-card-2">
              <div className="h-1.5 rounded-full bg-brand" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Kunlik tushum: bitta ko'rsatkich, bitta rang, har bir ustunga hover tooltip */
function DailyChart({ data, days }: { data: Stats["daily"]; days: number }) {
  const [hover, setHover] = useState<number | null>(null);
  // Buyurtmasiz kunlar ham ko'rinsin
  const map = new Map(data.map((d) => [d.date, d]));
  const series = Array.from({ length: days }, (_, i) => {
    const d = new Date(Date.now() + 5 * 3600_000 - (days - 1 - i) * 86400_000);
    const key = d.toISOString().slice(0, 10);
    return { date: key, label: `${key.slice(8, 10)}.${key.slice(5, 7)}`, sum: map.get(key)?.sum ?? 0, count: map.get(key)?.count ?? 0 };
  });
  const max = Math.max(...series.map((s) => s.sum), 1);
  const labelEvery = days > 14 ? 5 : 1;

  return (
    <Card>
      <h2 className="mb-4 font-bold">Kunlik tushum</h2>
      <div className="relative">
        <div className="flex h-48 items-end gap-[2px] border-b border-line">
          {series.map((s, i) => (
            <div key={s.date} className="relative flex h-full flex-1 items-end"
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(i)}>
              <div className={`w-full rounded-t-[4px] transition-opacity ${hover === null || hover === i ? "opacity-100" : "opacity-50"} bg-brand`}
                style={{ height: `${(s.sum / max) * 100}%`, minHeight: s.sum ? 2 : 0 }} />
              {hover === i && (
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-ink px-3 py-2 text-xs shadow-lg">
                  <div className="font-semibold">{s.label}</div>
                  <div className="tabular-nums">{som(s.sum)}</div>
                  <div className="text-muted">{s.count} ta buyurtma</div>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-[2px] text-[10px] text-muted">
          {series.map((s, i) => (
            <div key={s.date} className="flex-1 text-center">{i % labelEvery === 0 || i === series.length - 1 ? s.label : ""}</div>
          ))}
        </div>
      </div>
    </Card>
  );
}
