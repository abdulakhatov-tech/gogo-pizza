import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Product } from "@/lib/models";
import { parseOrder, AIConfigError, type MenuForAI } from "@/lib/ai/order-parser";

export const dynamic = "force-dynamic";

const schema = z.object({ text: z.string().trim().min(1, "Matn kiriting").max(500) });

/**
 * AI buyurtma yordamchisi: erkin matndan buyurtma QORALAMASINI qaytaradi.
 * Buyurtma yaratilmaydi — mijoz qoralamani ko'rib, tasdiqlaydi (POST /api/orders).
 */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Ma'lumot noto'g'ri" }, { status: 400 });
  }

  await connectDB();
  const products = await Product.find({ available: true })
    .sort({ sort: 1, createdAt: 1 })
    .select("name sizes")
    .lean();

  const menu: MenuForAI = {
    items: products.map((p) => ({
      id: String(p._id),
      name: p.name,
      sizes: p.sizes.map((s) => ({ label: s.label ?? "", price: s.price })),
    })),
  };

  try {
    const draft = await parseOrder(parsed.data.text, menu);
    return NextResponse.json({ draft });
  } catch (e) {
    if (e instanceof AIConfigError) {
      return NextResponse.json({ error: "AI yordamchi hozircha sozlanmagan." }, { status: 503 });
    }
    console.error("AI parse error:", e);
    return NextResponse.json({ error: "Buyurtmani tushunib bo'lmadi. Qayta urinib ko'ring." }, { status: 502 });
  }
}
