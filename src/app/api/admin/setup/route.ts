import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/admin-api";
import { appUrl } from "@/lib/bot";
import { tgApi } from "@/lib/orders";
import { Settings } from "@/lib/models";

/** Bir bosishda: webhook, chap pastdagi "Menyu" tugmasi va buyruqlar ro'yxatini sozlaydi */
export const POST = adminRoute(async () => {
  const api = tgApi();
  const url = appUrl();
  if (!url.startsWith("https://")) {
    return NextResponse.json({ error: "APP_URL https:// bilan boshlanishi kerak (Telegram talabi)" }, { status: 400 });
  }
  await api.setWebhook(`${url}/api/bot`, {
    secret_token: process.env.BOT_WEBHOOK_SECRET,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  });
  // Pastdagi ko'k "Menyu" tugmasi — Mini App'ni Telegram ichida ochadi (web_app).
  await api.setChatMenuButton({ menu_button: { type: "web_app", text: "🍕 Menyu", web_app: { url: `${url}/app` } } });
  // Buyruqlar menyusida faqat /start ko'rinadi. /stop va /promolar ishlaydi (yozilsa),
  // lekin ro'yxatni to'ldirmaydi — voz kechish e'lon xabaridagi tugma orqali ham mumkin.
  await api.setMyCommands([{ command: "start", description: "Menyu — buyurtma berish" }]);
  await api.setMyCommands(
    [
      { command: "hisobot", description: "Bugungi hisobot (/hisobot 7 — haftalik)" },
      { command: "id", description: "Chat ID" },
    ],
    { scope: { type: "all_group_chats" } },
  );
  // Bot username'ni saqlab qo'yamiz — saytdagi footerda ko'rsatish uchun
  const me = await api.getMe();
  if (me.username) await Settings.updateOne({ key: "main" }, { botUsername: me.username }, { upsert: true });

  const info = await api.getWebhookInfo();
  return NextResponse.json({ ok: true, webhook: info.url, pending: info.pending_update_count, bot: me.username });
});
