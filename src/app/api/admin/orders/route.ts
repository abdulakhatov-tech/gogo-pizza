import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/admin-api";
import { Order, OrderStatus } from "@/lib/models";
import { tashkentDayStart } from "@/lib/format";
import { remindStaleOrders } from "@/lib/orders";

export const dynamic = "force-dynamic";

/** ?scope=active (faol buyurtmalar) | today | all */
export const GET = adminRoute(async (req: Request) => {
  // Panel ochiq bo'lgan vaqtda ham kechikkan buyurtmalarni eslatib turamiz.
  // Odatda bo'sh so'rov — tez. Xatosi buyurtmalar ro'yxatiga ta'sir qilmaydi.
  try { await remindStaleOrders(); } catch { /* eslatma yuborilmasa ham ro'yxat qaytadi */ }

  const scope = new URL(req.url).searchParams.get("scope") ?? "active";
  const active: OrderStatus[] = ["new", "accepted", "ready", "on_way"];
  const filter =
    scope === "active" ? { status: { $in: active } }
    : scope === "today" ? { createdAt: { $gte: tashkentDayStart(0) } }
    : {};
  const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(scope === "all" ? 200 : 100).lean();
  return NextResponse.json({ orders });
});
