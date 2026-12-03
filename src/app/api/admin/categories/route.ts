import { NextResponse } from "next/server";
import { adminRoute, ensureRole } from "@/lib/admin-api";
import { Category, Product } from "@/lib/models";
import { categoryInput } from "@/lib/validators";

export const dynamic = "force-dynamic";

/** Admin uchun to'liq menyu: barcha kategoriyalar va mahsulotlar (yashirinlari ham) */
export const GET = adminRoute(async () => {
  const [categories, products] = await Promise.all([
    Category.find().sort({ sort: 1, createdAt: 1 }).lean(),
    Product.find().sort({ sort: 1, createdAt: 1 }).lean(),
  ]);
  return NextResponse.json({ categories, products });
});

export const POST = adminRoute(async (req: Request) => {
  await ensureRole("superadmin");
  const data = categoryInput.parse(await req.json());
  const count = await Category.countDocuments();
  const category = await Category.create({ ...data, sort: data.sort ?? count });
  return NextResponse.json({ category });
});
