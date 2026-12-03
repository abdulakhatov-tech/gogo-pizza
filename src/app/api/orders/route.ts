import { NextResponse } from "next/server";
import { createOrder, orderInputSchema, OrderError } from "@/lib/orders";
import { userFromRequest } from "@/lib/telegram-auth";

export async function POST(req: Request) {
  const user = userFromRequest(req);
  // Telegram sessiyasi yuborilgan-u, imzo yaroqsiz bo'lsa — jim turib web buyurtmaga aylanmasin
  if (!user && req.headers.get("x-telegram-init-data")) {
    return NextResponse.json({ error: "Sessiya eskirgan. Menyuni qayta oching." }, { status: 401 });
  }

  const parsed = orderInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Ma'lumotlar noto'g'ri" }, { status: 400 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || undefined;
  try {
    const { order, accessToken } = await createOrder(user, parsed.data, { ip });
    return NextResponse.json({ id: String(order._id), number: order.number, total: order.total, token: accessToken });
  } catch (e) {
    if (e instanceof OrderError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error(e);
    return NextResponse.json({ error: "Serverda xatolik. Iltimos, qayta urinib ko'ring." }, { status: 500 });
  }
}
