import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/admin-api";
import { ImageModel } from "@/lib/models";

const MAX = 3 * 1024 * 1024; // brauzer rasmni kichraytirib yuboradi, bu zaxira chegara
const TYPES = ["image/webp", "image/jpeg", "image/png"];

export const POST = adminRoute(async (req: Request) => {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Fayl topilmadi" }, { status: 400 });
  if (!TYPES.includes(file.type)) return NextResponse.json({ error: "Faqat JPG, PNG yoki WEBP" }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "Rasm juda katta (3 MB dan oshmasin)" }, { status: 400 });
  const img = await ImageModel.create({
    data: Buffer.from(await file.arrayBuffer()),
    contentType: file.type,
    size: file.size,
  });
  return NextResponse.json({ id: String(img._id), url: `/api/images/${img._id}` });
});
