import { NextResponse } from "next/server";
import { adminRoute } from "@/lib/admin-api";
import { appUrl } from "@/lib/bot";
import { tgApi } from "@/lib/orders";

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
  // Mini App (web_app) menyu tugmasi Telegram keshida eski sahifani ushlab qolib 404 berardi.
  // Shuning uchun uni olib tashlaymiz — menyu /start dagi brauzer havola tugmasi orqali ochiladi.
  await api.setChatMenuButton({ menu_button: { type: "default" } });
  await api.setMyCommands([
    { command: "start", description: "Botni ishga tushirish" },
    { command: "stop", description: "Chegirma xabarlarini o'chirish" },
    { command: "promolar", description: "Chegirma xabarlarini qaytarish" },
  ]);
  await api.setMyCommands(
    [
      { command: "hisobot", description: "Bugungi hisobot (/hisobot 7 — haftalik)" },
      { command: "id", description: "Chat ID" },
    ],
    { scope: { type: "all_group_chats" } },
  );
  const info = await api.getWebhookInfo();
  return NextResponse.json({ ok: true, webhook: info.url, pending: info.pending_update_count });
});
