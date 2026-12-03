import { NextResponse } from "next/server";
import { adminRoute, ensureRole } from "@/lib/admin-api";
import { Product } from "@/lib/models";
import { productInput } from "@/lib/validators";

export const POST = adminRoute(async (req: Request) => {
  await ensureRole("superadmin");
  const data = productInput.parse(await req.json());
  const count = await Product.countDocuments({ categoryId: data.categoryId });
  const product = await Product.create({ ...data, sort: data.sort ?? count });
  return NextResponse.json({ product });
});
