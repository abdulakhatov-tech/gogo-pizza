import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Customer, Order } from "@/lib/models";
import { userFromRequest } from "@/lib/telegram-auth";

export const dynamic = "force-dynamic";

/** Mijozning so'nggi buyurtmalari va oldingi ma'lumotlari (formani oldindan to'ldirish uchun) */
export async function GET(req: Request) {
  const user = userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await connectDB();
  const [orders, customer] = await Promise.all([
    Order.find({ "customer.tgId": user.id }).sort({ createdAt: -1 }).limit(10).lean(),
    Customer.findOne({ tgId: user.id }).lean(),
  ]);
  return NextResponse.json({
    profile: customer ? { name: customer.name, phone: customer.phone, address: customer.lastAddress } : null,
    orders: orders.map((o) => ({
      id: String(o._id),
      number: o.number,
      status: o.status,
      total: o.total,
      type: o.type,
      createdAt: o.createdAt,
      items: o.items.map((i) => ({ name: i.name, size: i.size, qty: i.qty })),
    })),
  });
}
