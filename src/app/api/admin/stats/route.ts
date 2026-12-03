import { NextResponse } from "next/server";
import { adminRoute, ensureRole } from "@/lib/admin-api";
import { getStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

export const GET = adminRoute(async (req: Request) => {
  await ensureRole("owner");
  const days = Math.min(Math.max(Number(new URL(req.url).searchParams.get("days")) || 1, 1), 90);
  return NextResponse.json(await getStats(days));
});
