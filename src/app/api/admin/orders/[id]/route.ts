import { NextResponse } from "next/server";
import { z } from "zod";
import { adminRoute } from "@/lib/admin-api";
import { ORDER_STATUSES } from "@/lib/models";
import { updateOrderStatus } from "@/lib/orders";

export const PATCH = adminRoute(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const { status } = z.object({ status: z.enum(ORDER_STATUSES) }).parse(await req.json());
  const order = await updateOrderStatus(id, status, "Admin panel");
  return NextResponse.json({ order });
});
