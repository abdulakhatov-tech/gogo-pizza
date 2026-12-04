import { NextResponse } from "next/server";
import { adminRoute, ensureRole } from "@/lib/admin-api";
import { processBroadcastBatch } from "@/lib/broadcast";

export const dynamic = "force-dynamic";
// Bitta partiya (BATCH_SIZE ta xabar) yuborish uchun yetarli vaqt
export const maxDuration = 60;

type P = { params: Promise<{ id: string }> };

export const POST = adminRoute(async (_req: Request, { params }: P) => {
  await ensureRole("owner");
  const { id } = await params;
  return NextResponse.json(await processBroadcastBatch(id));
});
