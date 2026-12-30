import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Category, getSettings, Product } from "@/lib/models";
import { productImage } from "@/lib/img";

// Menyu hamma mijoz uchun bir xil va kam o'zgaradi — javobni 30 soniyaga keshlaymiz.
// Shu bilan har ochilishda bazaga urmaymiz: menyu CDN'dan tarqatiladi va minglab mijozni
// bemalol ko'taradi. Menyu/narx/chegirma o'zgarishi eng ko'pi 30s ichida aks etadi.
export const revalidate = 30;

export async function GET() {
  let settings, categories, products;
  try {
    await connectDB();
    [settings, categories, products] = await Promise.all([
      getSettings(),
      Category.find({ active: true }).sort({ sort: 1, createdAt: 1 }).lean(),
      Product.find({ available: true }).sort({ sort: 1, createdAt: 1 }).lean(),
    ]);
  } catch {
    // DB yo'q (masalan, Docker build paytida oldindan render) — bo'sh menyu qaytaramiz.
    // ISR 30s ichida (yoki birinchi so'rovda) DB bilan qayta render qiladi.
    return NextResponse.json(
      { shop: null, categories: [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json({
    shop: {
      name: settings.shopName,
      slogan: settings.slogan,
      phone: settings.phone,
      address: settings.address,
      workHours: settings.workHours,
      deliveryFee: settings.deliveryFee,
      minOrder: settings.minOrder,
      isOpen: settings.isOpen,
      instagram: settings.instagram ?? "",
      botUsername: (settings.botUsername || process.env.BOT_USERNAME || "").replace(/^@/, "") || null,
    },
    categories: categories
      .map((c) => ({
        id: String(c._id),
        name: c.name,
        emoji: c.emoji,
        products: products
          .filter((p) => String(p.categoryId) === String(c._id))
          .map((p) => ({
            id: String(p._id),
            name: p.name,
            description: p.description,
            image: productImage({ imageUrl: p.imageUrl, imageId: p.imageId ? String(p.imageId) : null }, 600),
            discountPercent: p.discountPercent ?? 0,
            sizes: p.sizes.map((s) => ({ label: s.label ?? "", price: s.price })),
          })),
      }))
      .filter((c) => c.products.length > 0),
  });
}
