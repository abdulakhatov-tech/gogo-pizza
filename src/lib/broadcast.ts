import { GrammyError, InlineKeyboard } from "grammy";
import { Types } from "mongoose";
import { connectDB } from "./db";
import { Broadcast, BroadcastDoc, Customer, Product } from "./models";
import { discountedPrice, som } from "./format";
import { appUrl } from "./bot";
import { tgApi } from "./orders";

/** Har bir so'rovda yuboriladigan xabarlar soni (Vercel funksiya vaqti cheklovi ichida qolish uchun). */
export const BATCH_SIZE = 20;
/** Telegram ~30 xabar/sek limitidan oshmaslik uchun xabarlar orasidagi pauza. */
const SEND_GAP_MS = 45;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Faqat promodan voz kechmagan va botni bloklamagan mijozlar. */
const recipientFilter = {
  promoOptOut: { $ne: true },
  botBlocked: { $ne: true },
};

export async function countPromoRecipients(): Promise<number> {
  await connectDB();
  return Customer.countDocuments(recipientFilter);
}

export interface DiscountedItem {
  name: string;
  price: number;
  newPrice: number;
  discountPercent: number;
}

/** Hozir chegirmadagi mahsulotlar (eng arzoni birinchi narx bo'yicha). */
export async function discountedProducts(): Promise<DiscountedItem[]> {
  await connectDB();
  const products = await Product.find({ available: true, discountPercent: { $gt: 0 } })
    .sort({ sort: 1, createdAt: 1 })
    .lean();
  return products.map((p) => {
    const minPrice = Math.min(...p.sizes.map((s) => s.price));
    return {
      name: p.name,
      price: minPrice,
      newPrice: discountedPrice(minPrice, p.discountPercent),
      discountPercent: p.discountPercent ?? 0,
    };
  });
}

/** Chegirmali mahsulotlardan tayyor (lekin tahrirlanadigan) e'lon matni tuzadi. */
export function buildDiscountMessage(shopName: string, items: DiscountedItem[]): string {
  const head = `🔥 ${shopName} — chegirmalar!`;
  if (!items.length) {
    return `${head}\n\nYangi takliflar bilan tanishing va buyurtma bering 👇`;
  }
  const lines = items
    .slice(0, 15)
    .map((i) => `• ${i.name} — −${i.discountPercent}%  ${som(i.price)} → ${som(i.newPrice)}`);
  return (
    `${head}\n\n` +
    `Quyidagi taomlarga chegirma:\n${lines.join("\n")}\n\n` +
    `Shoshiling — buyurtmani hoziroq bering! 👇`
  );
}

/** E'lon xabariga qo'shiladigan tugmalar: menyu havolasi + "voz kechish". */
function promoKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .url("🍕 Buyurtma berish", `${appUrl()}/app`)
    .row()
    .text("🔕 Bunday xabarlar kerak emas", "promo:off");
}

type SendResult = "sent" | "blocked" | "failed";

async function sendOne(tgId: number, message: string, kb: InlineKeyboard): Promise<SendResult> {
  try {
    await tgApi().sendMessage(tgId, message, { reply_markup: kb });
    return "sent";
  } catch (e) {
    if (e instanceof GrammyError) {
      // 403 — bot bloklangan yoki hisob o'chirilgan: kelgusida o'tkazib yuboramiz
      if (e.error_code === 403) {
        await Customer.updateOne({ tgId }, { $set: { botBlocked: true } });
        return "blocked";
      }
      // 429 — juda tez: Telegram aytgancha kutib, bir marta qayta urinamiz
      const retry = e.parameters?.retry_after;
      if (e.error_code === 429 && retry) {
        await sleep((retry + 1) * 1000);
        try {
          await tgApi().sendMessage(tgId, message, { reply_markup: kb });
          return "sent";
        } catch {
          return "failed";
        }
      }
    }
    return "failed";
  }
}

export interface BatchProgress {
  id: string;
  total: number;
  sent: number;
  failed: number;
  blocked: number;
  processed: number;
  done: boolean;
  status: BroadcastDoc["status"];
}

function progressOf(b: BroadcastDoc): BatchProgress {
  return {
    id: String(b._id),
    total: b.total,
    sent: b.sent,
    failed: b.failed,
    blocked: b.blocked,
    processed: b.sent + b.failed + b.blocked,
    done: b.status !== "sending",
    status: b.status,
  };
}

/**
 * E'lonning navbatdagi partiyasini yuboradi. Brauzer (admin panel) tugaguncha
 * takror chaqiradi — har chaqiruv ko'pi bilan BATCH_SIZE ta xabar yuboradi,
 * shunda bitta so'rov Vercel funksiya vaqtidan oshmaydi.
 */
export async function processBroadcastBatch(id: string): Promise<BatchProgress> {
  await connectDB();
  if (!Types.ObjectId.isValid(id)) throw new Error("E'lon topilmadi");
  const b = await Broadcast.findById(id);
  if (!b) throw new Error("E'lon topilmadi");
  if (b.status !== "sending") return progressOf(b.toObject() as BroadcastDoc);

  const batch = await Customer.find({
    ...recipientFilter,
    ...(b.cursor ? { _id: { $gt: b.cursor } } : {}),
  })
    .sort({ _id: 1 })
    .limit(BATCH_SIZE)
    .select("_id tgId")
    .lean();

  if (!batch.length) {
    b.status = "done";
    await b.save();
    return progressOf(b.toObject() as BroadcastDoc);
  }

  const kb = promoKeyboard();
  let sent = 0,
    failed = 0,
    blocked = 0;
  for (let i = 0; i < batch.length; i++) {
    const r = await sendOne(batch[i].tgId, b.message, kb);
    if (r === "sent") sent++;
    else if (r === "blocked") blocked++;
    else failed++;
    if (i < batch.length - 1) await sleep(SEND_GAP_MS);
  }

  b.sent += sent;
  b.failed += failed;
  b.blocked += blocked;
  b.cursor = batch[batch.length - 1]._id as Types.ObjectId;
  if (batch.length < BATCH_SIZE) b.status = "done";
  await b.save();
  return progressOf(b.toObject() as BroadcastDoc);
}
