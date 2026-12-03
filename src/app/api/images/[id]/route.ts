import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { ImageModel } from "@/lib/models";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) return new Response("Not found", { status: 404 });
  await connectDB();
  const img = await ImageModel.findById(id).lean();
  if (!img) return new Response("Not found", { status: 404 });
  // Rasm ID'si o'zgarmaydi (yangi rasm = yangi ID), shuning uchun uzoq keshlash xavfsiz
  return new Response(new Uint8Array(img.data as Buffer), {
    headers: {
      "Content-Type": img.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
