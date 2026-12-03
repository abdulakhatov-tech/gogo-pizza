import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { remindStaleOrders } from "@/lib/orders";

export const dynamic = "force-dynamic";

/**
 * Qabul qilinmay turgan buyurtmalar uchun adminlarga eslatma.
 * Vercel Cron yoki istalgan tashqi cron (masalan cron-job.org) shu manzilni chaqiradi.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await connectDB();
  const result = await remindStaleOrders();
  return NextResponse.json({ ok: true, ...result });
}
