// Notifications mikroservisiga ulanuvchi (asosiy ilova tomonidan ishlatiladi).
//
// NOTIFICATIONS_URL belgilangan bo'lsagina servisga murojaat qiladi; aks holda
// jim turadi va ilova xabarlarni o'zi (to'g'ridan-to'g'ri) yuboradi — bu
// production'da (Vercel) standart holat. Chaqiruv "best-effort": servis
// javob bermasa ham buyurtma oqimi to'xtamaydi.

export interface NotifyMessage {
  chatId: number;
  text: string;
  parseMode?: "HTML" | "Markdown";
}

export function notificationsEnabled(): boolean {
  return !!process.env.NOTIFICATIONS_URL;
}

export async function notifyMessage(payload: NotifyMessage): Promise<void> {
  const base = process.env.NOTIFICATIONS_URL;
  if (!base) return;
  try {
    await fetch(`${base}/notifications/message`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Best-effort: servis yetib bo'lmasa ham jim o'tamiz.
  }
}
