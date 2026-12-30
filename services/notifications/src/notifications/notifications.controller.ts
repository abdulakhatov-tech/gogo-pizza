import { Body, Controller, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { NotificationsService } from "./notifications.service";
import { OrderStatusDto, SendMessageDto } from "./dto";

@ApiTags("notifications")
@Controller("notifications")
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Post("message")
  @ApiOperation({ summary: "Ixtiyoriy matnli Telegram xabari yuborish" })
  sendMessage(@Body() dto: SendMessageDto) {
    return this.service.sendMessage(dto);
  }

  @Post("order-status")
  @ApiOperation({ summary: "Buyurtma holati o'zgarishi haqida mijozga xabar" })
  orderStatus(@Body() dto: OrderStatusDto) {
    return this.service.orderStatus(dto);
  }
}
