import { NextResponse } from "next/server";
import { adminRoute, ensureRole } from "@/lib/admin-api";
import { Category, Product } from "@/lib/models";

// GoGo Pizza uchun namuna menyu. Narxlar taxminiy, admin paneldan o'zgartiriladi.
const SEED = [
  { name: "Pitsalar", emoji: "🍕", products: [
    { name: "Pepperoni", description: "Pepperoni kolbasasi, motsarella, pomidor sousi", sizes: [["25 sm", 55000], ["30 sm", 65000], ["35 sm", 80000]] },
    { name: "Margarita", description: "Motsarella, pomidor sousi, rayhon", sizes: [["25 sm", 45000], ["30 sm", 55000], ["35 sm", 68000]] },
    { name: "Go'shtli", description: "Mol go'shti, kolbasa, qo'ziqorin, motsarella", sizes: [["25 sm", 60000], ["30 sm", 72000], ["35 sm", 88000]] },
    { name: "Tovuqli", description: "Tovuq go'shti, qo'ziqorin, motsarella", sizes: [["25 sm", 52000], ["30 sm", 62000], ["35 sm", 76000]] },
    { name: "Assorti", description: "Go'sht, kolbasa, qo'ziqorin, zaytun, bulg'or qalampiri", sizes: [["25 sm", 62000], ["30 sm", 75000], ["35 sm", 92000]] },
  ]},
  { name: "Fast food", emoji: "🌯", products: [
    { name: "Lavash", description: "Mol go'shti, pomidor, bodring, chips, sous", sizes: [["Oddiy", 28000], ["Pishloqli", 32000]] },
    { name: "Burger", description: "Mol go'shti kotleti, salat, pomidor, sous", sizes: [["", 27000]] },
    { name: "Hot-dog", description: "", sizes: [["Oddiy", 15000], ["Kanadskiy", 20000]] },
    { name: "Kartoshka fri", description: "", sizes: [["", 15000]] },
  ]},
  { name: "Ichimliklar", emoji: "🥤", products: [
    { name: "Coca-Cola", description: "", sizes: [["0.5 L", 8000], ["1 L", 14000], ["1.5 L", 18000]] },
    { name: "Choy", description: "", sizes: [["", 3000]] },
  ]},
  { name: "Souslar", emoji: "🥫", products: [
    { name: "Ketchup", description: "", sizes: [["", 3000]] },
    { name: "Sarimsoqli sous", description: "", sizes: [["", 3000]] },
  ]},
] as const;

export const POST = adminRoute(async () => {
  await ensureRole("superadmin");
  if ((await Category.countDocuments()) > 0) {
    return NextResponse.json({ error: "Menyu bo'sh emas, namuna faqat bo'sh menyuga yuklanadi" }, { status: 400 });
  }
  for (const [ci, c] of SEED.entries()) {
    const cat = await Category.create({ name: c.name, emoji: c.emoji, sort: ci });
    await Product.insertMany(
      c.products.map((p, pi) => ({
        categoryId: cat._id, name: p.name, description: p.description, sort: pi,
        sizes: p.sizes.map(([label, price]) => ({ label, price })),
      })),
    );
  }
  return NextResponse.json({ ok: true });
});
