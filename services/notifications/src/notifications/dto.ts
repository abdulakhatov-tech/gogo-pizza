import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsInt, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import { ORDER_STATUSES, type OrderStatus } from "./status-label";

export class SendMessageDto {
  @ApiProperty({ example: -5117522047, description: "Telegram chat ID" })
  @IsInt()
  chatId!: number;

  @ApiProperty({ example: "Buyurtmangiz yo'lga chiqdi 🚗" })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  text!: string;

  @ApiPropertyOptional({ enum: ["HTML", "Markdown"] })
  @IsOptional()
  @IsEnum(["HTML", "Markdown"])
  parseMode?: "HTML" | "Markdown";
}

export class OrderStatusDto {
  @ApiProperty({ example: 12345678, description: "Mijozning Telegram chat ID'si" })
  @IsInt()
  chatId!: number;

  @ApiProperty({ example: 1042, description: "Buyurtma raqami" })
  @IsInt()
  orderNumber!: number;

  @ApiProperty({ enum: ORDER_STATUSES, example: "on_way" })
  @IsEnum(ORDER_STATUSES)
  status!: OrderStatus;
}
