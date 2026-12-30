// AI buyurtma yordamchisining umumiy tiplari.
// SDK import QILMAYDI — shuning uchun client (brauzer) kodida ham bemalol
// ishlatiladi (faqat tip, runtime kodi yo'q).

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
