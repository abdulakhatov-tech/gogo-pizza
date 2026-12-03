import { NextResponse } from "next/server";
import { adminRoute, ensureRole } from "@/lib/admin-api";
import { Category, Product } from "@/lib/models";
import { categoryInput } from "@/lib/validators";

type P = { params: Promise<{ id: string }> };

export const PATCH = adminRoute(async (req: Request, { params }: P) => {
  await ensureRole("superadmin");
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const parsed = categoryInput.partial().parse(body) as Record<string, unknown>;
  // Faqat yuborilgan maydonlar — default qiymatlar (masalan emoji) boshqasini bosib ketmasin
  const data = Object.fromEntries(Object.keys(body).filter((k) => k in parsed).map((k) => [k, parsed[k]]));
  const category = await Category.findByIdAndUpdate(id, data, { new: true });
  return NextResponse.json({ category });
});

export const DELETE = adminRoute(async (_req: Request, { params }: P) => {
  await ensureRole("superadmin");
  const { id } = await params;
  const n = await Product.countDocuments({ categoryId: id });
  if (n > 0) return NextResponse.json({ error: `Avval bu bo'limdagi ${n} ta mahsulotni o'chiring yoki ko'chiring` }, { status: 400 });
  await Category.findByIdAndDelete(id);
  return NextResponse.json({ ok: true });
});
