import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSettings } from "@/lib/models";
import { adminChatId, tgApi } from "@/lib/orders";
import { getStats, statsText } from "@/lib/stats";

export const dynamic = "force-dynamic";

/** Kunlik hisobot. Vercel Cron yoki istalgan tashqi cron shu manzilni chaqiradi. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await connectDB();
  const chatId = await adminChatId();
  if (!chatId) return NextResponse.json({ error: "Admin guruh sozlanmagan" }, { status: 400 });
  const s = await getSettings();
  await tgApi().sendMessage(chatId, statsText(await getStats(1), s.shopName));
  return NextResponse.json({ ok: true });
}
