import { Api, InlineKeyboard } from "grammy";
import { Types } from "mongoose";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { connectDB } from "./db";
import {
  Customer, getSettings, nextOrderNumber, Order, OrderDoc, OrderStatus, PAYMENT_METHODS, Product,
} from "./models";
import { discountedPrice, formatTime, nextStatuses, PAYMENT_LABEL, som, STATUS_LABEL } from "./format";
import type { TgUser } from "./telegram-auth";
import { notifyMessage } from "./notifications-client";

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
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
  comment: z.string().trim().max(300).optional(),
  payment: z.enum(PAYMENT_METHODS),
});
export type OrderInput = z.infer<typeof orderInputSchema>;

export class OrderError extends Error {}

// Saytdan kelgan buyurtmalar uchun suiiste'molga qarshi cheklovlar
const WEB_ACTIVE_STATUSES: OrderStatus[] = ["new", "accepted", "ready", "on_way"];

async function checkWebLimits(phone: string, ipHash?: string) {
  // 10 daqiqada bitta IP'dan ko'pi bilan 3 ta buyurtma
  if (ipHash) {
    const since = new Date(Date.now() - 10 * 60 * 1000);
    const recent = await Order.countDocuments({ ipHash, createdAt: { $gte: since } });
    if (recent >= 3) {
      throw new OrderError("Juda ko'p buyurtma. Iltimos, birozdan keyin urinib ko'ring yoki qo'ng'iroq qiling.");
    }
  }
  // Bitta raqamda ko'pi bilan 3 ta faol buyurtma (oxirgi 9 raqam bo'yicha)
  const last9 = phone.replace(/\D/g, "").slice(-9);
  if (last9) {
    const active = await Order.countDocuments({
      "customer.phone": new RegExp(last9 + "$"),
      status: { $in: WEB_ACTIVE_STATUSES },
    });
    if (active >= 3) {
      throw new OrderError("Bu raqamda bir nechta faol buyurtma bor. Iltimos, operator bilan bog'laning.");
    }
  }
}

export async function createOrder(user: TgUser | null, input: OrderInput, meta: { ip?: string } = {}) {
  await connectDB();
  const settings = await getSettings();
  if (!settings.isOpen) throw new OrderError("Hozir buyurtma qabul qilinmayapti. Ish vaqti: " + settings.workHours);
  if (input.type === "delivery" && !input.address && !input.location) {
    throw new OrderError("Yetkazib berish manzilini kiriting yoki joylashuvni yuboring");
  }

  const isWeb = user === null;
  const ipHash = meta.ip ? createHash("sha256").update(meta.ip).digest("hex").slice(0, 32) : undefined;
  if (isWeb) await checkWebLimits(input.phone, ipHash);

  // Narxlar mijozdan emas, bazadan olinadi
  const ids = [...new Set(input.items.map((i) => i.productId))];
  const products = await Product.find({ _id: { $in: ids } }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const items = input.items.map((i) => {
    const p = byId.get(i.productId);
    if (!p || !p.available) throw new OrderError(`"${p?.name ?? "Mahsulot"}" hozir mavjud emas`);
    const size = p.sizes[i.sizeIndex];
    if (!size) throw new OrderError(`"${p.name}" uchun o'lcham topilmadi`);
    // Narx bazadan olinadi va chegirma shu yerda qo'llanadi — klient narxiga ishonilmaydi
    return { productId: p._id, name: p.name, size: size.label ?? "", price: discountedPrice(size.price, p.discountPercent), qty: i.qty };
  });

  const itemsTotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  if (settings.minOrder && itemsTotal < settings.minOrder) {
    throw new OrderError(`Minimal buyurtma: ${som(settings.minOrder)}`);
  }
  const deliveryFee = input.type === "delivery" ? settings.deliveryFee : 0;

  const accessToken = isWeb ? randomBytes(8).toString("hex") : undefined;
  const order = await Order.create({
    number: await nextOrderNumber(),
    customer: { tgId: user?.id, name: input.name, phone: input.phone },
    items,
    type: input.type,
    address: input.type === "delivery" ? input.address : undefined,
    location: input.type === "delivery" ? input.location : undefined,
    comment: input.comment || undefined,
    payment: input.payment,
    itemsTotal,
    deliveryFee,
    total: itemsTotal + deliveryFee,
    status: "new",
    source: isWeb ? "web" : "telegram",
    accessToken,
    ipHash,
    history: [{ status: "new", at: new Date(), by: "mijoz" }],
  });

  if (user) {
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
  }

  // Xabarlar yuborilmasa ham buyurtma saqlanib qoladi
  const obj = order.toObject() as OrderDoc;
  const tasks: Promise<unknown>[] = [notifyAdminNew(obj)];
  if (obj.customer?.tgId) tasks.push(notifyCustomerNew(obj));
  // Notifications mikroservisi ulangan bo'lsa (NOTIFICATIONS_URL), adminlarga
  // qo'shimcha oddiy xabarni o'sha servis orqali yuboramiz. Production'da
  // (Vercel, flag yo'q) bu o'tkazib yuboriladi — mavjud oqim o'zgarmaydi.
  if (process.env.NOTIFICATIONS_URL) {
    const chat = await adminChatId();
    if (chat) tasks.push(notifyMessage({ chatId: chat, text: `🆕 Yangi buyurtma #${obj.number} — ${som(obj.total ?? 0)}` }));
  }
  await Promise.allSettled(tasks);
  return { order, accessToken };
}

/** Saytdan berilgan buyurtmani keyinroq Telegram hisobiga bog'lash */
export async function linkWebOrder(orderId: string, token: string, tgId: number) {
  if (!Types.ObjectId.isValid(orderId)) return null;
  await connectDB();
  return (await Order.findOneAndUpdate(
    { _id: orderId, accessToken: token, source: "web" },
    { "customer.tgId": tgId },
    { new: true, lean: true },
  )) as OrderDoc | null;
}

// ---------- Admin guruh uchun karta ----------
/** Telefonni bir bosishda qo'ng'iroq qilsa bo'ladigan havolaga aylantiradi */
function telLink(phone: string) {
  const digits = phone.replace(/[^\d+]/g, "");
  const tel = digits.startsWith("+") ? digits : `+${digits}`;
  return `<a href="tel:${tel}">${esc(phone)}</a>`;
}

/** Joylashuvni "Xaritada ochish" havolasiga biriktiradi (Google Maps) */
function mapLink(lat: number, lng: number) {
  return `<a href="https://www.google.com/maps/search/?api=1&amp;query=${lat},${lng}">🗺 Xaritada ochish</a>`;
}

export function adminOrderText(o: OrderDoc) {
  const items = o.items.map(
    (i) => `• ${esc(i.name ?? "")}${i.size ? ` (${esc(i.size)})` : ""} × ${i.qty} — <b>${som((i.price ?? 0) * (i.qty ?? 0))}</b>`,
  );

  // Yetkazib berish / olib ketish qismi
  const delivery =
    o.type === "delivery"
      ? [
          "🚗 <b>Yetkazib berish</b>",
          o.address ? `📍 ${esc(o.address)}` : "",
          o.location && o.location.lat != null && o.location.lng != null ? mapLink(o.location.lat, o.location.lng) : "",
          !o.address && !(o.location && o.location.lat != null && o.location.lng != null) ? "📍 <i>Manzil ko'rsatilmagan</i>" : "",
        ]
      : ["🏃 <b>Olib ketish</b>"];

  // Bo'limlar — orasida bo'sh qator bilan ajratiladi
  const sections = [
    [
      `🧾 <b>Buyurtma #${o.number}</b> · ${STATUS_LABEL[o.status]}`,
      `🕒 ${formatTime(o.createdAt)}${o.source === "web" ? " · 🌐 Sayt" : ""}`,
    ],
    [
      `👤 <b>${esc(o.customer?.name ?? "—")}</b>`,
      o.customer?.phone ? `📞 ${telLink(o.customer.phone)}` : "",
    ],
    [
      ...delivery,
      PAYMENT_LABEL[o.payment],
      o.comment ? `💬 ${esc(o.comment)}` : "",
    ],
    [
      "🍽 <b>Buyurtma:</b>",
      ...items,
      o.deliveryFee ? `➕ Yetkazib berish — ${som(o.deliveryFee)}` : "",
    ],
    [`💰 <b>Jami: ${som(o.total ?? 0)}</b>`],
  ];

  return sections
    .map((s) => s.filter(Boolean).join("\n"))
    .filter(Boolean)
    .join("\n\n");
}

const BUTTON_LABEL: Record<string, string> = {
  accepted: "👨‍🍳 Qabul qilish",
  ready: "✅ Tayyor",
  on_way: "🚗 Yo'lga chiqdi",
  done: "📦 Topshirildi",
  cancelled: "❌ Bekor",
};

/** APP_URL to'g'ri bo'lsa admin panel manzili, aks holda null */
function panelBase(): string | null {
  const u = (process.env.APP_URL || "").replace(/\/$/, "");
  return u.startsWith("https://") ? u : null;
}

export function adminOrderKeyboard(o: OrderDoc) {
  const kb = new InlineKeyboard();
  const actions = nextStatuses(o.status, o.type);
  for (const s of actions) kb.text(BUTTON_LABEL[s], `st:${o._id}:${s}`);
  // Har bir buyurtmada to'g'ridan-to'g'ri admin panelda shu buyurtmani ochadigan havola
  const base = panelBase();
  if (base) {
    if (actions.length) kb.row();
    kb.url("🖥 Panelda ochish", `${base}/admin?q=${o.number}`);
  }
  return kb;
}

async function notifyAdminNew(o: OrderDoc) {
  const chatId = await adminChatId();
  if (!chatId) return;
  const msg = await tgApi().sendMessage(chatId, adminOrderText(o), {
    reply_markup: adminOrderKeyboard(o),
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
  });
  await Order.updateOne({ _id: o._id }, { adminMessageId: msg.message_id, adminChatId: chatId });
}

/** HTML parse_mode uchun xavfsiz qilish */
function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ---------- Mijozga boradigan bitta "holat kartasi" ----------
// Mijozga har holat uchun ALOHIDA xabar yuborilmaydi (chalkashib ketadi). Buning o'rniga
// buyurtma tafsilotlari + joriy holatni ko'rsatadigan BITTA xabar yuboriladi va har
// o'zgarishda o'sha xabar tahrirlanib boradi.
const CUSTOMER_STATUS: Partial<Record<OrderStatus, { emoji: string; title: string; body: string }>> = {
  new: { emoji: "🧾", title: "Qabul qilindi", body: "Operator buyurtmangizni tez orada tasdiqlaydi. Holat shu xabarda yangilanib boradi." },
  accepted: { emoji: "👨‍🍳", title: "Tasdiqlandi", body: "Buyurtmangiz tasdiqlandi va tayyorlanmoqda." },
  ready: { emoji: "✅", title: "Tayyor", body: "Buyurtmangiz tayyor bo'ldi." },
  on_way: { emoji: "🚗", title: "Yo'lda", body: "Kuryer yo'lga chiqdi, tez orada yetib boradi." },
  done: { emoji: "📦", title: "Topshirildi", body: "Buyurtma topshirildi. Yoqimli ishtaha! 🍕" },
  cancelled: { emoji: "❌", title: "Bekor qilindi", body: "Afsuski, buyurtmangiz bekor qilindi." },
};

/** Mijozga boradigan yagona xabar matni — tafsilotlar + joriy holat */
function customerCardText(o: OrderDoc, phone?: string) {
  const info = CUSTOMER_STATUS[o.status] ?? CUSTOMER_STATUS.new!;
  const lines = o.items.map(
    (i) => `• ${esc(i.name ?? "")}${i.size ? ` (${esc(i.size)})` : ""} × ${i.qty} — ${som((i.price ?? 0) * (i.qty ?? 0))}`,
  );
  const where = o.type === "delivery" ? "🚗 Yetkazib berish" : "🏃 Olib ketish";
  const contact = o.status === "cancelled" && phone ? `\n\n📞 Savollar bo'lsa: ${esc(phone)}` : "";
  return (
    `${info.emoji} <b>Buyurtma #${o.number} — ${info.title}</b>\n` +
    `\n${lines.join("\n")}` +
    (o.deliveryFee ? `\n• Yetkazib berish — ${som(o.deliveryFee)}` : "") +
    `\n\n💰 Jami: <b>${som(o.total ?? 0)}</b>` +
    `\n${where}` +
    `\n\n${info.body}${contact}`
  );
}

async function notifyCustomerNew(o: OrderDoc) {
  if (!o.customer?.tgId) return;
  try {
    const msg = await tgApi().sendMessage(o.customer.tgId, customerCardText(o), { parse_mode: "HTML" });
    await Order.updateOne({ _id: o._id }, { customerMessageId: msg.message_id });
  } catch {
    /* mijoz botni bloklagan/suhbatni o'chirgan bo'lishi mumkin — jim o'tamiz */
  }
}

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
      api.editMessageText(updated.adminChatId, updated.adminMessageId, `${adminOrderText(updated)}\n<i>— ${esc(by)}</i>`, {
        reply_markup: adminOrderKeyboard(updated),
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
      }),
    );
  }
  // Mijozga: alohida xabar o'rniga mavjud "holat kartasi"ni tahrirlaymiz (chalkashmasin).
  // Xabar topilmasa yoki tahrir bo'lmasa (o'chirilgan/eski), yangi xabar yuboriladi.
  if (CUSTOMER_STATUS[status] && updated.customer?.tgId) {
    const settings = await getSettings();
    const chatId = updated.customer.tgId;
    const text = customerCardText(updated, settings.phone);
    const sendAndStore = async () => {
      try {
        const m = await api.sendMessage(chatId, text, { parse_mode: "HTML" });
        await Order.updateOne({ _id: updated._id }, { customerMessageId: m.message_id });
      } catch {
        /* mijoz botni bloklagan bo'lishi mumkin */
      }
    };
    if (updated.customerMessageId) {
      tasks.push(api.editMessageText(chatId, updated.customerMessageId, text, { parse_mode: "HTML" }).then(() => {}, sendAndStore));
    } else {
      tasks.push(sendAndStore());
    }
  }
  await Promise.allSettled(tasks);
  return updated;
}

// ---------- Qabul qilinmagan buyurtmalar uchun eslatma ----------
/** Shuncha daqiqa "new" holatda tursa, adminlarga eslatma yuboriladi */
export const STALE_REMIND_MINUTES = 3;
/** Bundan eski "new" buyurtmalar (tashlab ketilgan/test) eslatilmaydi */
const STALE_MAX_AGE_MINUTES = 180;

/**
 * "new" holatida STALE_REMIND_MINUTES daqiqadan ko'proq turgan buyurtmalar uchun
 * admin guruhiga bir martalik eslatma yuboradi (qabul tugmalari bilan).
 * Cron orqali ham, admin panel so'rovi orqali ham xavfsiz chaqirilishi mumkin.
 */
export async function remindStaleOrders() {
  await connectDB();
  const chatId = await adminChatId();
  if (!chatId) return { reminded: 0 };

  const now = Date.now();
  const stale = await Order.find({
    status: "new",
    createdAt: { $lte: new Date(now - STALE_REMIND_MINUTES * 60_000), $gte: new Date(now - STALE_MAX_AGE_MINUTES * 60_000) },
    staleNotifiedAt: { $exists: false },
  })
    .select("+staleNotifiedAt")
    .lean<OrderDoc[]>();

  const api = tgApi();
  let reminded = 0;
  for (const o of stale) {
    // Atomik belgilash: ikki jarayon bir vaqtda yubormasligi uchun
    const res = await Order.updateOne(
      { _id: o._id, status: "new", staleNotifiedAt: { $exists: false } },
      { staleNotifiedAt: new Date() },
    );
    if (res.modifiedCount !== 1) continue;

    const mins = Math.round((now - new Date(o.createdAt).getTime()) / 60_000);
    const text =
      `⏰ <b>DIQQAT:</b> #${o.number} buyurtma <b>${mins} daqiqadan</b> beri qabul qilinmadi!\n` +
      `👤 <b>${esc(o.customer?.name ?? "—")}</b>${o.customer?.phone ? ` — ${telLink(o.customer.phone)}` : ""}\n` +
      `💰 ${som(o.total ?? 0)}\n\n` +
      `Iltimos, tezda qabul qiling yoki mijoz bilan bog'laning.`;
    try {
      await api.sendMessage(chatId, text, {
        reply_markup: adminOrderKeyboard(o),
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        ...(o.adminChatId === chatId && o.adminMessageId
          ? { reply_parameters: { message_id: o.adminMessageId, allow_sending_without_reply: true } }
          : {}),
      });
      reminded++;
    } catch {
      /* yuborilmasa ham buyurtma belgilangan, qayta spam bo'lmaydi */
    }
  }
  return { reminded };
}
