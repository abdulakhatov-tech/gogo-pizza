import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/admin-api";
import { Category, Product } from "@/lib/models";
import { categoryInput } from "@/lib/validators";

type P = { params: Promise<{ id: string }> };

export const PATCH = adminRoute(async (req: Request, { params }: P) => {
  const { id } = await params;
  const data = categoryInput.partial().parse(await req.json());
  const category = await Category.findByIdAndUpdate(id, data, { new: true });
  return NextResponse.json({ category });
});

export const DELETE = adminRoute(async (_req: Request, { params }: P) => {
  const { id } = await params;
  const n = await Product.countDocuments({ categoryId: id });
  if (n > 0) return NextResponse.json({ error: `Avval bu bo'limdagi ${n} ta mahsulotni o'chiring yoki ko'chiring` }, { status: 400 });
  await Category.findByIdAndDelete(id);
  return NextResponse.json({ ok: true });
});
