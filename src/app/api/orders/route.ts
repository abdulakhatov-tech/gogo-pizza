import { NextResponse } from "next/server";
import { createOrder, orderInputSchema, OrderError } from "@/lib/orders";
import { userFromRequest } from "@/lib/telegram-auth";

export async function POST(req: Request) {
  const user = userFromRequest(req);
  if (!user) return NextResponse.json({ error: "Iltimos, buyurtmani Telegram bot orqali bering" }, { status: 401 });

  const parsed = orderInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Ma'lumotlar noto'g'ri" }, { status: 400 });
  }
  try {
    const order = await createOrder(user, parsed.data);
    return NextResponse.json({ id: String(order._id), number: order.number, total: order.total });
  } catch (e) {
    if (e instanceof OrderError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error(e);
    return NextResponse.json({ error: "Serverda xatolik. Iltimos, qayta urinib ko'ring." }, { status: 500 });
  }
}
