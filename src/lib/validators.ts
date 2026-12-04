import { Types } from "mongoose";
import { z } from "zod";

const objectId = z.string().refine((v) => Types.ObjectId.isValid(v), "ID noto'g'ri");

export const categoryInput = z.object({
  name: z.string().trim().min(1, "Nomini kiriting").max(40),
  emoji: z.string().trim().max(8).default("🍕"),
  sort: z.number().int().optional(),
  active: z.boolean().optional(),
});

export const productInput = z.object({
  categoryId: objectId,
  name: z.string().trim().min(1, "Nomini kiriting").max(60),
  description: z.string().trim().max(300).default(""),
  imageUrl: z.string().url().nullable().optional(),
  imagePublicId: z.string().max(300).nullable().optional(),
  imageId: objectId.nullable().optional(),
  sizes: z
    .array(z.object({ label: z.string().trim().max(20).default(""), price: z.number().int().min(0, "Narx manfiy bo'lmasin") }))
    .min(1, "Kamida bitta narx kiriting")
    .max(6),
  available: z.boolean().default(true),
  discountPercent: z.number().int().min(0).max(90).optional(),
  sort: z.number().int().optional(),
});

export const settingsInput = z.object({
  shopName: z.string().trim().min(1).max(60),
  slogan: z.string().trim().max(80),
  phone: z.string().trim().max(30),
  address: z.string().trim().max(120),
  workHours: z.string().trim().max(40),
  deliveryFee: z.number().int().min(0),
  minOrder: z.number().int().min(0),
  isOpen: z.boolean(),
  instagram: z.string().trim().max(200),
  adminChatId: z.number().int().nullable(),
});

export const broadcastInput = z.object({
  message: z.string().trim().min(1, "Xabar matnini kiriting").max(3000, "Xabar juda uzun (3000 belgigacha)"),
});
