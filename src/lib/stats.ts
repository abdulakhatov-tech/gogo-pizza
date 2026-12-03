import { connectDB } from "./db";
import { Order } from "./models";
import { PAYMENT_LABEL, som, tashkentDayStart } from "./format";

export interface Stats {
  days: number;
  count: number;
  revenue: number;
  avgCheck: number;
  cancelled: number;
  byPayment: { method: string; count: number; sum: number }[];
  byType: { type: string; count: number; sum: number }[];
  top: { name: string; qty: number; sum: number }[];
  daily: { date: string; count: number; sum: number }[];
}

/** days=1 — bugun, days=7 — so'nggi 7 kun (bugun bilan) */
export async function getStats(days = 1): Promise<Stats> {
  await connectDB();
  const from = tashkentDayStart(days - 1);
  const match = { createdAt: { $gte: from }, status: { $ne: "cancelled" } };

  const [summary, byPayment, byType, top, daily, cancelled] = await Promise.all([
    Order.aggregate([{ $match: match }, { $group: { _id: null, count: { $sum: 1 }, revenue: { $sum: "$total" } } }]),
    Order.aggregate([{ $match: match }, { $group: { _id: "$payment", count: { $sum: 1 }, sum: { $sum: "$total" } } }]),
    Order.aggregate([{ $match: match }, { $group: { _id: "$type", count: { $sum: 1 }, sum: { $sum: "$total" } } }]),
    Order.aggregate([
      { $match: match },
      { $unwind: "$items" },
      {
        $group: {
          _id: { $concat: ["$items.name", { $cond: [{ $gt: ["$items.size", ""] }, { $concat: [" (", "$items.size", ")"] }, ""] }] },
          qty: { $sum: "$items.qty" },
          sum: { $sum: { $multiply: ["$items.qty", "$items.price"] } },
        },
      },
      { $sort: { qty: -1 } },
      { $limit: 10 },
    ]),
    Order.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Tashkent" } },
          count: { $sum: 1 },
          sum: { $sum: "$total" },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Order.countDocuments({ createdAt: { $gte: from }, status: "cancelled" }),
  ]);

  const count = summary[0]?.count ?? 0;
  const revenue = summary[0]?.revenue ?? 0;
  return {
    days,
    count,
    revenue,
    avgCheck: count ? Math.round(revenue / count) : 0,
    cancelled,
    byPayment: byPayment.map((p) => ({ method: p._id, count: p.count, sum: p.sum })),
    byType: byType.map((t) => ({ type: t._id, count: t.count, sum: t.sum })),
    top: top.map((t) => ({ name: t._id, qty: t.qty, sum: t.sum })),
    daily: daily.map((d) => ({ date: d._id, count: d.count, sum: d.sum })),
  };
}

export function statsText(s: Stats, shopName: string) {
  const title = s.days === 1 ? "Bugungi hisobot" : `So'nggi ${s.days} kun`;
  const pay = s.byPayment.length
    ? s.byPayment.map((p) => `  ${PAYMENT_LABEL[p.method] ?? p.method}: ${som(p.sum)} (${p.count} ta)`).join("\n")
    : "  —";
  const top = s.top.length
    ? s.top.slice(0, 5).map((t, i) => `${i + 1}. ${t.name} — ${t.qty} ta`).join("\n")
    : "—";
  return [
    `📊 ${title} — ${shopName}\n`,
    `Buyurtmalar: ${s.count} ta`,
    `Tushum: ${som(s.revenue)}`,
    `O'rtacha chek: ${som(s.avgCheck)}`,
    `Bekor qilingan: ${s.cancelled} ta\n`,
    `To'lov turlari:\n${pay}\n`,
    `🏆 Eng ko'p sotilgan:\n${top}`,
  ].join("\n");
}
