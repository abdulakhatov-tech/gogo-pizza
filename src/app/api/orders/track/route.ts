import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Order } from "@/lib/models";

export const dynamic = "force-dynamic";

const schema = z.object({
  orders: z
    .array(z.object({ id: z.string(), token: z.string().regex(/^[a-f0-9]{16}$/) }))
    .max(20),
});

/** Saytdan (Telegramsiz) berilgan buyurtmalar holatini kuzatish. Oching: token = sir. */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ orders: [] });

  const refs = parsed.data.orders.filter((o) => Types.ObjectId.isValid(o.id));
  if (refs.length === 0) return NextResponse.json({ orders: [] });

  await connectDB();
  const orders = await Order.find({
    $or: refs.map((r) => ({ _id: r.id, accessToken: r.token })),
  })
    .sort({ createdAt: -1 })
    .lean();

  return NextResponse.json({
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
