// Buyurtma holatlari va ularning mijozga ko'rinadigan o'zbekcha nomlari.
// Bu servis xabar matnini O'ZI shakllantiradi (mikroservis o'z mantig'iga ega).

export const ORDER_STATUSES = ["new", "accepted", "ready", "on_way", "done", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const LABEL: Record<OrderStatus, string> = {
  new: "🆕 Yangi buyurtma",
  accepted: "✅ Qabul qilindi",
  ready: "🍕 Tayyor",
  on_way: "🚗 Yo'lga chiqdi",
  done: "🎉 Topshirildi",
  cancelled: "❌ Bekor qilindi",
};

export function statusLabel(status: OrderStatus): string {
  return LABEL[status];
}

export function orderStatusText(orderNumber: number, status: OrderStatus): string {
  return `🧾 Buyurtma #${orderNumber}: ${statusLabel(status)}`;
}
