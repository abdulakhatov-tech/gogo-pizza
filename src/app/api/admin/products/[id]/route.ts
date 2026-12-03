import { NextResponse } from "next/server";
import { adminRoute, currentRole, ensureRole, ForbiddenError } from "@/lib/admin-api";
import { ImageModel, Product } from "@/lib/models";
import { productInput } from "@/lib/validators";
import { roleAtLeast } from "@/lib/roles";

type P = { params: Promise<{ id: string }> };

export const PATCH = adminRoute(async (req: Request, { params }: P) => {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const bodyKeys = Object.keys(body);

  // Oddiy admin faqat "sotuvda bor/yo'q" ni o'zgartira oladi; qolgan tahrir superadmin/owner uchun
  const role = await currentRole();
  if (!roleAtLeast(role, "superadmin")) {
    if (bodyKeys.length !== 1 || bodyKeys[0] !== "available" || typeof body.available !== "boolean") {
      throw new ForbiddenError("Siz faqat mahsulotning 'bor/yo'q' holatini o'zgartira olasiz");
    }
  }

  const parsed = productInput.partial().parse(body) as Record<string, unknown>;
  // Faqat mijoz yuborgan maydonlarni yangilaymiz — partial parse default qiymatlarni qo'shib,
  // (masalan description="") boshqa maydonlarni o'chirib yubormasligi uchun
  const data = Object.fromEntries(bodyKeys.filter((k) => k in parsed).map((k) => [k, parsed[k]]));

  const before = await Product.findById(id).lean();
  const product = await Product.findByIdAndUpdate(id, data, { new: true });
  // Eski bazadagi rasm (legacy imageId) almashtirilgan/olib tashlangan bo'lsa — bazada joy egallamasin
  if (before?.imageId && String(product?.imageId ?? "") !== String(before.imageId)) {
    await ImageModel.findByIdAndDelete(before.imageId);
  }
  return NextResponse.json({ product });
});

export const DELETE = adminRoute(async (_req: Request, { params }: P) => {
  await ensureRole("superadmin");
  const { id } = await params;
  const p = await Product.findByIdAndDelete(id);
  if (p?.imageId) await ImageModel.findByIdAndDelete(p.imageId);
  return NextResponse.json({ ok: true });
});
