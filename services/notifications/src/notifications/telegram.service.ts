import { Injectable, Logger } from "@nestjs/common";
import { Api } from "grammy";

/**
 * Telegram bilan ishlaydigan yagona joy. BOT_TOKEN bo'lmasa — xabar faqat logga
 * yoziladi (demo rejim), shunda servisni token'siz ham sinab ko'rish mumkin.
 */
@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);
  private readonly api: Api | null;

  constructor() {
    const token = process.env.BOT_TOKEN;
    this.api = token ? new Api(token) : null;
    if (!this.api) {
      this.logger.warn("BOT_TOKEN sozlanmagan — xabarlar faqat logga yoziladi (demo rejim).");
    }
  }

  async sendMessage(
    chatId: number,
    text: string,
    parseMode?: "HTML" | "Markdown",
  ): Promise<{ sent: boolean }> {
    if (!this.api) {
      this.logger.log(`[DEMO] chat ${chatId} ← ${text}`);
      return { sent: false };
    }
    try {
      await this.api.sendMessage(chatId, text, parseMode ? { parse_mode: parseMode } : undefined);
      return { sent: true };
    } catch (e) {
      // Best-effort: Telegram rad etsa (chat topilmadi, bloklangan) servis
      // yiqilmaydi — xato logga yoziladi, natijada sent=false qaytadi.
      this.logger.warn(`Telegram xabari yuborilmadi (chat ${chatId}): ${e instanceof Error ? e.message : e}`);
      return { sent: false };
    }
  }
}
