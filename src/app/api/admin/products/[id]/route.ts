import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/admin-api";
import { ImageModel, Product } from "@/lib/models";
import { productInput } from "@/lib/validators";

type P = { params: Promise<{ id: string }> };

export const PATCH = adminRoute(async (req: Request, { params }: P) => {
  const { id } = await params;
  const data = productInput.partial().parse(await req.json());
  const before = await Product.findById(id).lean();
  const product = await Product.findByIdAndUpdate(id, data, { new: true });
  // Eski rasm almashtirilgan bo'lsa, bazada joy egallamasin
  if (before?.imageId && "imageId" in data && String(before.imageId) !== String(data.imageId)) {
    await ImageModel.findByIdAndDelete(before.imageId);
  }
  return NextResponse.json({ product });
});

export const DELETE = adminRoute(async (_req: Request, { params }: P) => {
  const { id } = await params;
  const p = await Product.findByIdAndDelete(id);
  if (p?.imageId) await ImageModel.findByIdAndDelete(p.imageId);
  return NextResponse.json({ ok: true });
});
