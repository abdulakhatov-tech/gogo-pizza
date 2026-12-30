import { NotificationsService } from "./notifications.service";
import { TelegramService } from "./telegram.service";
import { orderStatusText, statusLabel } from "./status-label";

// Telegram'ni soxta (fake) qilib, haqiqiy xabar yubormaymiz — faqat chaqiruvni kuzatamiz.
class FakeTelegram {
  calls: { chatId: number; text: string; parseMode?: string }[] = [];
  async sendMessage(chatId: number, text: string, parseMode?: "HTML" | "Markdown") {
    this.calls.push({ chatId, text, parseMode });
    return { sent: true };
  }
}

describe("status-label", () => {
  it("har bir holat uchun o'zbekcha nom beradi", () => {
    expect(statusLabel("on_way")).toContain("Yo'lga");
    expect(statusLabel("done")).toContain("Topshirildi");
  });

  it("orderStatusText buyurtma raqamini qo'shadi", () => {
    expect(orderStatusText(1042, "ready")).toBe("🧾 Buyurtma #1042: 🍕 Tayyor");
  });
});

describe("NotificationsService", () => {
  let fake: FakeTelegram;
  let service: NotificationsService;

  beforeEach(() => {
    fake = new FakeTelegram();
    service = new NotificationsService(fake as unknown as TelegramService);
  });

  it("sendMessage matnni o'zgartirmay uzatadi", async () => {
    const res = await service.sendMessage({ chatId: 5, text: "Salom", parseMode: "HTML" });
    expect(res).toEqual({ sent: true, text: "Salom" });
    expect(fake.calls[0]).toEqual({ chatId: 5, text: "Salom", parseMode: "HTML" });
  });

  it("orderStatus matnni holatdan shakllantiradi", async () => {
    const res = await service.orderStatus({ chatId: 7, orderNumber: 1042, status: "on_way" });
    expect(res.text).toBe("🧾 Buyurtma #1042: 🚗 Yo'lga chiqdi");
    expect(fake.calls[0].chatId).toBe(7);
    expect(fake.calls[0].text).toBe(res.text);
  });
});
