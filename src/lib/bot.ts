import { Bot, InlineKeyboard, InputFile } from "grammy";
import path from "node:path";
import { connectDB } from "./db";
import { Customer, getSettings, ORDER_STATUSES, OrderStatus } from "./models";
import { adminChatId, adminOrderKeyboard, adminOrderText, linkWebOrder, OrderError, updateOrderStatus } from "./orders";
import { som, STATUS_LABEL } from "./format";
import { getStats, statsText } from "./stats";

let _bot: Bot | null = null;

export function appUrl() {
  const url = process.env.APP_URL;
  if (!url) throw new Error("APP_URL sozlanmagan");
  return url.replace(/\/$/, "");
}

export function getBot() {
  if (_bot) return _bot;
  const token = process.env.BOT_TOKEN;
  if (!token) throw new Error("BOT_TOKEN sozlanmagan");
  const bot = new Bot(token);

  // Menyuni brauzerda ochadigan havola tugmasi (Mini App webview emas — keshsiz, ishonchli).
  // Pastida esa saytning asosiy sahifasiga o'tadigan tugma.
  const openBtn = () =>
    new InlineKeyboard()
      .url("🍕 Menyu — buyurtma berish", `${appUrl()}/app`)
      .row()
      .url("🌐 Asosiy sahifa", appUrl());
  // Eski (boshqa ilova qoldirgan) pastki tugmalar panelini tozalash uchun.
  const clearKb = { remove_keyboard: true as const };
  const isAdminChat = async (chatId: number) => chatId === (await adminChatId());

  bot.use(async (_ctx, next) => {
    await connectDB();
    await next();
  });

  // Chegirma xabarlariga qayta obuna bo'lish tugmasi
  const resubscribeKb = () => new InlineKeyboard().text("🔔 Chegirma xabarlarini qaytarish", "promo:on");

  bot.command("start", async (ctx) => {
    if (ctx.chat.type !== "private") return;
    // Botga qaytgan bo'lsa, "bloklangan" belgisini olib tashlaymiz (yana xabar yuborsa bo'ladi)
    if (ctx.from) await Customer.updateOne({ tgId: ctx.from.id }, { $set: { botBlocked: false } });

    // Saytdan berilgan buyurtmani shu hisobga bog'lash: /start o_<id>_<token>
    const payload = typeof ctx.match === "string" ? ctx.match.match(/^o_([a-f0-9]{24})_([a-f0-9]{16})$/) : null;
    if (payload && ctx.from) {
      const linked = await linkWebOrder(payload[1], payload[2], ctx.from.id);
      if (linked) {
        await ctx.reply(
          `✅ Buyurtma #${linked.number} Telegram'ingizga ulandi.\n` +
            `Jami: ${som(linked.total ?? 0)}\n` +
            `Holat: ${STATUS_LABEL[linked.status]}\n\n` +
            `Holat o'zgarganda shu yerga xabar beramiz.`,
          { reply_markup: openBtn() },
        );
        return;
      }
    }

    const s = await getSettings();
    const caption =
      `🍕 ${s.shopName}\n🔥 ${s.slogan}\n\n` +
      `Assalomu alaykum, ${ctx.from?.first_name}! Quyidagi tugma orqali menyuni oching va bir necha bosishda buyurtma bering 👇\n\n` +
      `🚗 Yetkazib berish yoki 🏃 olib ketish — o'zingizga qulayini tanlang.\n\n` +
      `🕙 Ish vaqti: ${s.workHours}\n📍 ${s.address}\n📞 ${s.phone}`;
    try {
      await ctx.replyWithPhoto(new InputFile(path.join(process.cwd(), "public", "logo.png")), {
        caption,
        reply_markup: openBtn(),
      });
    } catch {
      await ctx.reply(caption, { reply_markup: openBtn() });
    }
  });

  bot.command("id", (ctx) => ctx.reply(`Chat ID: ${ctx.chat.id}`));

  // ----- Chegirma/promo xabarlaridan voz kechish va qaytarish -----
  bot.command("stop", async (ctx) => {
    if (ctx.chat.type !== "private" || !ctx.from) return;
    await Customer.updateOne({ tgId: ctx.from.id }, { $set: { promoOptOut: true } }, { upsert: true });
    await ctx.reply(
      "🔕 Bo'ldi — bundan buyon chegirma va aksiya xabarlarini yubormaymiz.\n\n" +
        "Buyurtma holati haqidagi xabarlar avvalgidek keladi. Fikringiz o'zgarsa, quyidagi tugmani bosing 👇",
      { reply_markup: resubscribeKb() },
    );
  });

  bot.command("promolar", async (ctx) => {
    if (ctx.chat.type !== "private" || !ctx.from) return;
    await Customer.updateOne({ tgId: ctx.from.id }, { $set: { promoOptOut: false } }, { upsert: true });
    await ctx.reply("🔔 Chegirma va aksiya xabarlari yoqildi. Yangi chegirmalardan birinchi bo'lib xabardor bo'lasiz!");
  });

  bot.callbackQuery("promo:off", async (ctx) => {
    if (ctx.from) await Customer.updateOne({ tgId: ctx.from.id }, { $set: { promoOptOut: true } }, { upsert: true });
    await ctx.answerCallbackQuery({ text: "🔕 Bundan buyon bunday xabarlar kelmaydi", show_alert: true });
    try {
      await ctx.editMessageReplyMarkup({ reply_markup: resubscribeKb() });
    } catch {
      /* xabar eski bo'lsa tahrirlab bo'lmaydi — muhim emas */
    }
  });

  bot.callbackQuery("promo:on", async (ctx) => {
    if (ctx.from) await Customer.updateOne({ tgId: ctx.from.id }, { $set: { promoOptOut: false } }, { upsert: true });
    await ctx.answerCallbackQuery({ text: "🔔 Chegirma xabarlari qaytarildi", show_alert: true });
    try {
      await ctx.editMessageReplyMarkup();
    } catch {
      /* muhim emas */
    }
  });

  bot.command("hisobot", async (ctx) => {
    if (!(await isAdminChat(ctx.chat.id))) return;
    const days = Number(ctx.match) || 1;
    const s = await getSettings();
    await ctx.reply(statsText(await getStats(Math.min(Math.max(days, 1), 90)), s.shopName));
  });

  bot.callbackQuery(/^st:([a-f0-9]{24}):(\w+)$/, async (ctx) => {
    if (!ctx.chat || !(await isAdminChat(ctx.chat.id))) return ctx.answerCallbackQuery("Ruxsat yo'q");
    const status = ctx.match[2] as OrderStatus;
    if (!ORDER_STATUSES.includes(status)) return ctx.answerCallbackQuery();
    try {
      const updated = await updateOrderStatus(ctx.match[1], status, ctx.from.first_name);
      await ctx.answerCallbackQuery("✅");
      // updateOrderStatus asl buyurtma kartasini (adminMessageId) yangilaydi.
      // Agar tugma boshqa xabardan — masalan "qabul qilinmadi" eslatmasidan — bosilgan bo'lsa,
      // o'sha xabar o'zgarmay qolardi. Uni ham yangilangan kartaga aylantiramiz: tugma va matn to'g'ri bo'lsin.
      const clickedId = ctx.callbackQuery.message?.message_id;
      if (clickedId && clickedId !== updated.adminMessageId) {
        try {
          await ctx.editMessageText(adminOrderText(updated), {
            parse_mode: "HTML",
            link_preview_options: { is_disabled: true },
            reply_markup: adminOrderKeyboard(updated),
          });
        } catch {
          /* eski/tahrirlab bo'lmaydigan xabar — muhim emas */
        }
      }
    } catch (e) {
      await ctx.answerCallbackQuery({
        text: e instanceof OrderError ? e.message : "Xatolik yuz berdi",
        show_alert: true,
      });
    }
  });

  bot.on("message", async (ctx) => {
    if (ctx.chat.type !== "private") return;
    await ctx.reply("Buyurtma berish uchun /start bosing 👇", { reply_markup: clearKb });
  });

  bot.catch((err) => console.error("Bot xatosi:", err.error));
  return (_bot = bot);
}
