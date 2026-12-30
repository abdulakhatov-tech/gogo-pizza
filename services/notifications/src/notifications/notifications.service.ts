import { Injectable } from "@nestjs/common";
import { TelegramService } from "./telegram.service";
import { OrderStatusDto, SendMessageDto } from "./dto";
import { orderStatusText } from "./status-label";

export interface NotifyResult {
  sent: boolean;
  text: string;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly telegram: TelegramService) {}

  /** Ixtiyoriy matnli xabar yuborish. */
  async sendMessage(dto: SendMessageDto): Promise<NotifyResult> {
    const { sent } = await this.telegram.sendMessage(dto.chatId, dto.text, dto.parseMode);
    return { sent, text: dto.text };
  }

  /** Buyurtma holati o'zgarishi haqida mijozga xabar. Matn shu yerda shakllanadi. */
  async orderStatus(dto: OrderStatusDto): Promise<NotifyResult> {
    const text = orderStatusText(dto.orderNumber, dto.status);
    const { sent } = await this.telegram.sendMessage(dto.chatId, text);
    return { sent, text };
  }
}
