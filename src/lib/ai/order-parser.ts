// AI buyurtma yordamchisi.
//
// Mijozning erkin matnini ("2 ta katta pepperoni, Zafarobodga yetkazib ber")
// strukturaviy buyurtma qoralamasiga aylantiradi — FAQAT menyudagi mahsulotlar
// bilan. Natija foydalanuvchiga ko'rsatiladi va u tasdiqlaydi; bu yerda hech
// qanday buyurtma yaratilmaydi.
//
// Dizayn tamoyillari (AI Native):
//  - Strukturaviy prompt: rol + aniq cheklovlar + misollar.
//  - Modelning chiqishi tool (JSON schema) bilan majburlanadi — erkin matn emas.
//  - Model qaytargan hamma narsa menyuga qarab QAYTA tekshiriladi; narx serverda
//    menyudan olinadi, modelga ishonilmaydi.

import Anthropic from "@anthropic-ai/sdk";

export interface MenuItemForAI {
  id: string;
  name: string;
  sizes: { label: string; price: number }[];
}
export interface MenuForAI {
  items: MenuItemForAI[];
}

export interface DraftItem {
  productId: string;
  sizeIndex: number;
  qty: number;
  // Tekshiruvdan keyin serverda to'ldiriladi (ko'rsatish uchun):
  name: string;
  size: string;
  price: number;
}

export interface OrderDraft {
  items: DraftItem[];
  type: "delivery" | "pickup" | null;
  address: string | null;
  comment: string | null;
  /** Model menyuga moslay olmagan parchalar (mijozga aniqlashtirish uchun). */
  unmatched: string[];
  confidence: "high" | "medium" | "low";
}

export class AIConfigError extends Error {}

export const DEFAULT_AI_MODEL = process.env.AI_MODEL || "claude-haiku-5-5";

// Model qaytaradigan xom shakl (tekshirishdan oldin).
interface RawDraft {
  items?: { productId?: string; sizeIndex?: number; qty?: number }[];
  type?: string | null;
  address?: string | null;
  comment?: string | null;
  unmatched?: string[];
  confidence?: string;
}

const TOOL_NAME = "draft_order";

const tool: Anthropic.Tool = {
  name: TOOL_NAME,
  description: "Mijoz matnidan tushunilgan buyurtma qoralamasini qaytaradi.",
  input_schema: {
    type: "object",
    properties: {
      items: {
        type: "array",
        description: "Faqat menyu katalogidagi mahsulotlar.",
        items: {
          type: "object",
          properties: {
            productId: { type: "string", description: "Katalogdagi mahsulot id'si (aynan ko'chiring)." },
            sizeIndex: { type: "integer", description: "Mahsulotning sizes ro'yxatidagi tanlangan o'lcham indeksi (0 dan)." },
            qty: { type: "integer", description: "Soni (1 dan katta)." },
          },
          required: ["productId", "sizeIndex", "qty"],
        },
      },
      type: {
        type: ["string", "null"],
        enum: ["delivery", "pickup", null],
        description: "Yetkazib berish yoki olib ketish. Aniq bo'lmasa null.",
      },
      address: { type: ["string", "null"], description: "Yetkazish manzili, agar aytilgan bo'lsa." },
      comment: { type: ["string", "null"], description: "Qo'shimcha izoh (masalan 'achchiq qo'shma')." },
      unmatched: {
        type: "array",
        items: { type: "string" },
        description: "Menyuga moslay olmagan so'rov parchalari.",
      },
      confidence: {
        type: "string",
        enum: ["high", "medium", "low"],
        description: "Umumiy ishonch darajasi.",
      },
    },
    required: ["items", "type", "address", "comment", "unmatched", "confidence"],
  },
};

function buildSystemPrompt(): string {
  // Rol + cheklovlar + misollar (strukturaviy prompting).
  return [
    "Siz GoGo Pizza pitsaxonasining buyurtma yordamchisisiz.",
    "Vazifa: mijozning o'zbekcha erkin matnini menyuga mos strukturaviy buyurtmaga aylantirish.",
    "",
    "QAT'IY QOIDALAR:",
    "- Faqat berilgan menyu katalogidagi mahsulotlarni tanlang. Menyuda yo'q narsani o'ylab topmang.",
    "- Har bir mahsulot uchun productId'ni katalogdan aynan ko'chiring.",
    "- O'lchamni mijoz so'ziga qarab tanlang: 'katta'/'kichik'/'o'rta' yoki '25/30/35 sm' kabi so'zlarni mahsulotning sizes label'lariga moslang. Aniq bo'lmasa, eng mos (yoki birinchi) o'lchamni oling.",
    "- Soni aytilmagan bo'lsa 1 deb oling.",
    "- 'yetkazib ber', 'dostavka', manzil aytilsa type=delivery; 'olib ketaman', 'o'zim olaman' bo'lsa type=pickup; aniq bo'lmasa null.",
    "- Menyuga moslay olmagan so'rov qismlarini unmatched'ga yozing (masalan menyuda yo'q taom).",
    "- Narx yoki jami hisoblamang — buni server qiladi.",
    "- Har doim draft_order tool'i orqali javob bering.",
    "",
    "MISOLLAR (katalog o'zgarishi mumkin, mantiqqa e'tibor bering):",
    "- 'Ikkita katta pepperoni, Zafarobodga' → pepperoni mahsulotining katta o'lchami, qty=2, type=delivery, address='Zafarobod'.",
    "- '1 margarita o'zim olib ketaman' → margarita, qty=1, type=pickup.",
    "- 'bitta kola va sushi' (menyuda sushi yo'q) → kola qo'shiladi, 'sushi' unmatched'ga tushadi.",
  ].join("\n");
}

function buildCatalog(menu: MenuForAI): string {
  return menu.items
    .map((p) => {
      const sizes = p.sizes.map((s, i) => `${i}:${s.label || "standart"}(${s.price})`).join(", ");
      return `- id=${p.id} | ${p.name} | o'lchamlar: ${sizes}`;
    })
    .join("\n");
}

/** Model chiqishini menyuga qarab tekshiradi va narxni serverda to'ldiradi. */
export function validateDraft(raw: RawDraft, menu: MenuForAI): OrderDraft {
  const byId = new Map(menu.items.map((p) => [p.id, p]));
  const items: DraftItem[] = [];
  const unmatched = Array.isArray(raw.unmatched) ? [...raw.unmatched] : [];

  for (const it of raw.items ?? []) {
    const p = it.productId ? byId.get(it.productId) : undefined;
    const sizeIndex = Number(it.sizeIndex);
    const qty = Math.min(50, Math.max(1, Math.floor(Number(it.qty) || 1)));
    if (!p || !Number.isInteger(sizeIndex) || sizeIndex < 0 || sizeIndex >= p.sizes.length) {
      // Modelning noto'g'ri tanlovi — jim yutmaymiz, aniqlashtirishga yuboramiz.
      if (p) unmatched.push(`${p.name} (o'lcham noaniq)`);
      continue;
    }
    const size = p.sizes[sizeIndex];
    items.push({ productId: p.id, sizeIndex, qty, name: p.name, size: size.label || "", price: size.price });
  }

  const type = raw.type === "delivery" || raw.type === "pickup" ? raw.type : null;
  const confidence =
    raw.confidence === "high" || raw.confidence === "medium" || raw.confidence === "low"
      ? raw.confidence
      : items.length > 0
        ? "medium"
        : "low";

  return {
    items,
    type,
    address: raw.address?.trim() || null,
    comment: raw.comment?.trim() || null,
    unmatched,
    confidence,
  };
}

export interface ParseOptions {
  apiKey?: string;
  model?: string;
}

/** Erkin matndan buyurtma qoralamasini chiqaradi. */
export async function parseOrder(
  text: string,
  menu: MenuForAI,
  opts: ParseOptions = {},
): Promise<OrderDraft> {
  const apiKey = opts.apiKey ?? process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new AIConfigError("ANTHROPIC_API_KEY sozlanmagan");
  if (!text.trim()) return validateDraft({ items: [], unmatched: [], confidence: "low" }, menu);
  if (menu.items.length === 0) throw new AIConfigError("Menyu bo'sh");

  const client = new Anthropic({ apiKey });
  const res = await client.messages.create({
    model: opts.model ?? DEFAULT_AI_MODEL,
    max_tokens: 1024,
    system: buildSystemPrompt(),
    tools: [tool],
    tool_choice: { type: "tool", name: TOOL_NAME },
    messages: [
      {
        role: "user",
        content: `MENYU KATALOGI:\n${buildCatalog(menu)}\n\nMIJOZ MATNI:\n"""${text}"""`,
      },
    ],
  });

  const block = res.content.find(
    (b): b is Anthropic.ToolUseBlock => b.type === "tool_use" && b.name === TOOL_NAME,
  );
  if (!block) return validateDraft({ items: [], unmatched: [text], confidence: "low" }, menu);

  return validateDraft(block.input as RawDraft, menu);
}
