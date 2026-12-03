/**
 * Lokal ishlab chiqish uchun: botni webhook o'rniga long polling bilan ishga tushiradi.
 *   npm run bot:dev
 * Production'da (Vercel/serverda) bu kerak emas — u yerda /api/bot webhook ishlaydi.
 */
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());

async function main() {
  const { getBot } = await import("../src/lib/bot");
  const bot = getBot();
  await bot.api.deleteWebhook();
  await bot.start({ onStart: (me) => console.log(`@${me.username} polling rejimida ishga tushdi`) });
}
main();
