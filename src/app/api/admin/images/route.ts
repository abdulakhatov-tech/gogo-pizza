import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { adminRoute, ensureRole } from "@/lib/admin-api";
import { ImageModel } from "@/lib/models";

const MAX = 10 * 1024 * 1024; // Cloudinary katta rasmni o'zi kichraytiradi; bu faqat zaxira chegara
const TYPES = ["image/webp", "image/jpeg", "image/png"];
const FOLDER = "gogo-pizza";

function cloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret };
}

/**
 * Rasm yuklash rejimi.
 * - Cloudinary sozlangan bo'lsa: imzolangan to'g'ridan-to'g'ri yuklash ma'lumotlarini qaytaradi
 *   (fayl brauzerdan to'g'ridan-to'g'ri Cloudinary'ga ketadi — serverdan o'tmaydi).
 * - Aks holda: mode "mongodb" — brauzer faylni POST /api/admin/images orqali yuboradi.
 */
export const GET = adminRoute(async () => {
  await ensureRole("superadmin");
  const cfg = cloudinary();
  if (!cfg) return NextResponse.json({ mode: "mongodb" });

  const timestamp = Math.floor(Date.now() / 1000);
  // Imzo: faylsiz, alifbo tartibidagi parametrlar + api_secret ning sha1 hash'i
  const toSign = `folder=${FOLDER}&timestamp=${timestamp}`;
  const signature = createHash("sha1").update(toSign + cfg.apiSecret).digest("hex");

  return NextResponse.json({
    mode: "cloudinary",
    cloudName: cfg.cloudName,
    apiKey: cfg.apiKey,
    timestamp,
    signature,
    folder: FOLDER,
  });
});

/** Zaxira yo'l: Cloudinary sozlanmagan bo'lsa, rasm bazada saqlanadi (legacy). */
export const POST = adminRoute(async (req: Request) => {
  await ensureRole("superadmin");
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Fayl topilmadi" }, { status: 400 });
  if (!TYPES.includes(file.type)) return NextResponse.json({ error: "Faqat JPG, PNG yoki WEBP" }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "Rasm juda katta (10 MB dan oshmasin)" }, { status: 400 });
  const img = await ImageModel.create({
    data: Buffer.from(await file.arrayBuffer()),
    contentType: file.type,
    size: file.size,
  });
  return NextResponse.json({ id: String(img._id), url: `/api/images/${img._id}` });
});
