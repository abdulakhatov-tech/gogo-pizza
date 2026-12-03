import { Api, InlineKeyboard } from "grammy";
import { Types } from "mongoose";
import { z } from "zod";
import { connectDB } from "./db";
import {
  Customer, getSettings, nextOrderNumber, Order, OrderDoc, OrderStatus, PAYMENT_METHODS, Product,
} from "./models";
import { formatTime, nextStatuses, PAYMENT_LABEL, som, STATUS_LABEL } from "./format";
import type { TgUser } from "./telegram-auth";

let _api: Api | null = null;
export function tgApi() {
  const token = process.env.BOT_TOKEN;
  if (!token) throw new Error("BOT_TOKEN sozlanmagan");
  return (_api ??= new Api(token));
}

export async function adminChatId(): Promise<number | null> {
  const s = await getSettings();
  return s.adminChatId ?? (Number(process.env.ADMIN_CHAT_ID) || null);
}

// ---------- Buyurtma yaratish ----------
export const orderInputSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().refine((v) => Types.ObjectId.isValid(v)),
        sizeIndex: z.number().int().min(0),
        qty: z.number().int().min(1).max(50),
      }),
    )
    .min(1)
    .max(50),
  name: z.string().trim().min(1).max(60),
  phone: z.string().trim().regex(/^\+?\d[\d\s-]{8,16}$/, "Telefon raqam noto'g'ri"),
  type: z.enum(["delivery", "pickup"]),
  address: z.string().trim().max(300).optional(),
  comment: z.string().trim().max(300).optional(),
  payment: z.enum(PAYMENT_METHODS),
});
export type OrderInput = z.infer<typeof orderInputSchema>;

export class OrderError extends Error {}

export async function createOrder(user: TgUser, input: OrderInput) {
  await connectDB();
  const settings = await getSettings();
  if (!settings.isOpen) throw new OrderError("Hozir buyurtma qabul qilinmayapti. Ish vaqti: " + settings.workHours);
  if (input.type === "delivery" && !input.address) throw new OrderError("Yetkazib berish manzilini kiriting");

  // Narxlar mijozdan emas, bazadan olinadi
  const ids = [...new Set(input.items.map((i) => i.productId))];
  const products = await Product.find({ _id: { $in: ids } }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const items = input.items.map((i) => {
    const p = byId.get(i.productId);
    if (!p || !p.available) throw new OrderError(`"${p?.name ?? "Mahsulot"}" hozir mavjud emas`);
    const size = p.sizes[i.sizeIndex];
    if (!size) throw new OrderError(`"${p.name}" uchun o'lcham topilmadi`);
    return { productId: p._id, name: p.name, size: size.label ?? "", price: size.price, qty: i.qty };
  });

  const itemsTotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  if (settings.minOrder && itemsTotal < settings.minOrder) {
    throw new OrderError(`Minimal buyurtma: ${som(settings.minOrder)}`);
  }
  const deliveryFee = input.type === "delivery" ? settings.deliveryFee : 0;

  const order = await Order.create({
    number: await nextOrderNumber(),
    customer: { tgId: user.id, name: input.name, phone: input.phone },
    items,
    type: input.type,
    address: input.type === "delivery" ? input.address : undefined,
    comment: input.comment || undefined,
    payment: input.payment,
    itemsTotal,
    deliveryFee,
    total: itemsTotal + deliveryFee,
    status: "new",
    history: [{ status: "new", at: new Date(), by: "mijoz" }],
  });

  await Customer.updateOne(
    { tgId: user.id },
    {
      $set: {
        name: input.name,
        username: user.username,
        phone: input.phone,
        ...(input.address ? { lastAddress: input.address } : {}),
      },
      $inc: { ordersCount: 1 },
    },
    { upsert: true },
  );

  // Xabarlar yuborilmasa ham buyurtma saqlanib qoladi
  await Promise.allSettled([notifyAdminNew(order.toObject() as OrderDoc), notifyCustomerNew(order.toObject() as OrderDoc)]);
  return order;
}

// ---------- Admin guruh uchun karta ----------
export function adminOrderText(o: OrderDoc) {
  const lines = o.items.map(
    (i) => `• ${i.name}${i.size ? ` (${i.size})` : ""} × ${i.qty} = ${som((i.price ?? 0) * (i.qty ?? 0))}`,
  );
  return [
    `🧾 Buyurtma #${o.number}  •  ${formatTime(o.createdAt)}`,
    `👤 ${o.customer?.name} — ${o.customer?.phone}`,
    o.type === "delivery" ? `🚗 Yetkazib berish: ${o.address}` : "🏃 Olib ketish",
    `💰 ${PAYMENT_LABEL[o.payment]}`,
    o.comment ? `💬 ${o.comment}` : "",
    "",
    ...lines,
    o.deliveryFee ? `• Yetkazib berish: ${som(o.deliveryFee)}` : "",
    `\nJami: ${som(o.total ?? 0)}`,
    `\nHolat: ${STATUS_LABEL[o.status]}`,
  ]
    .filter((l) => l !== "")
    .join("\n");
}

const BUTTON_LABEL: Record<string, string> = {
  accepted: "👨‍🍳 Qabul qilish",
  ready: "✅ Tayyor",
  on_way: "🚗 Yo'lga chiqdi",
  done: "📦 Topshirildi",
  cancelled: "❌ Bekor",
};

export function adminOrderKeyboard(o: OrderDoc) {
  const kb = new InlineKeyboard();
  for (const s of nextStatuses(o.status, o.type)) kb.text(BUTTON_LABEL[s], `st:${o._id}:${s}`);
  return kb;
}

async function notifyAdminNew(o: OrderDoc) {
  const chatId = await adminChatId();
  if (!chatId) return;
  const msg = await tgApi().sendMessage(chatId, adminOrderText(o), { reply_markup: adminOrderKeyboard(o) });
  await Order.updateOne({ _id: o._id }, { adminMessageId: msg.message_id, adminChatId: chatId });
}

async function notifyCustomerNew(o: OrderDoc) {
  await tgApi().sendMessage(
    o.customer!.tgId,
    `✅ Buyurtmangiz #${o.number} qabul qilindi!\nJami: ${som(o.total ?? 0)}\n\nOperator tez orada tasdiqlaydi. Holat o'zgarganda sizga xabar beramiz.`,
  );
}

// ---------- Holatni o'zgartirish (bot tugmasi va admin panel uchun umumiy) ----------
const CUSTOMER_MSG: Partial<Record<OrderStatus, string>> = {
  accepted: "👨‍🍳 Buyurtmangiz tasdiqlandi va tayyorlanmoqda.",
  ready: "✅ Buyurtmangiz tayyor!",
  on_way: "🚗 Kuryer yo'lga chiqdi, tez orada yetib boradi.",
  done: "📦 Buyurtma topshirildi. Yoqimli ishtaha! 🍕",
  cancelled: "❌ Afsuski, buyurtmangiz bekor qilindi.",
};

export async function updateOrderStatus(orderId: string, status: OrderStatus, by: string) {
  await connectDB();
  const order = await Order.findById(orderId).lean<OrderDoc>();
  if (!order) throw new OrderError("Buyurtma topilmadi");
  if (!nextStatuses(order.status, order.type).includes(status)) {
    throw new OrderError(`${STATUS_LABEL[order.status]} holatidan ${STATUS_LABEL[status]} ga o'tib bo'lmaydi`);
  }
  const updated = await Order.findOneAndUpdate(
    { _id: orderId, status: order.status }, // bir vaqtda ikki kishi bosganda himoya
    { status, $push: { history: { status, at: new Date(), by } } },
    { new: true, lean: true },
  ) as OrderDoc | null;
  if (!updated) throw new OrderError("Buyurtma allaqachon o'zgartirilgan, sahifani yangilang");

  const api = tgApi();
  const tasks: Promise<unknown>[] = [];
  if (updated.adminChatId && updated.adminMessageId) {
    tasks.push(
      api.editMessageText(updated.adminChatId, updated.adminMessageId, `${adminOrderText(updated)} (${by})`, {
        reply_markup: adminOrderKeyboard(updated),
      }),
    );
  }
  const msg = CUSTOMER_MSG[status];
  if (msg) {
    const settings = await getSettings();
    const extra = status === "cancelled" ? `\nSavollar bo'lsa: ${settings.phone}` : "";
    tasks.push(api.sendMessage(updated.customer!.tgId, `Buyurtma #${updated.number}: ${msg}${extra}`));
  }
  await Promise.allSettled(tasks);
  return updated;
}
