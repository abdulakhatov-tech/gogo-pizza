// Spec-first API client.
//
// Tiplar `public/openapi.yaml` dan generatsiya qilinadi (`npm run gen:api`),
// shuning uchun API shartnomasi — yagona haqiqat manbai. Spec o'zgarsa,
// `npm run gen:api` qayta ishga tushiriladi va mos kelmagan joylar TypeScript
// xatosi sifatida chiqadi.

import type { components, operations } from "./api-types";
import type { OrderDraft } from "./ai/types";

export type { OrderDraft } from "./ai/types";

// ---- Spec'dan olingan qulay tip aliaslari ----
export type Shop = components["schemas"]["Shop"];
export type Category = components["schemas"]["Category"];
export type Product = components["schemas"]["Product"];
export type Size = components["schemas"]["Size"];
export type MenuResponse = components["schemas"]["MenuResponse"];
export type CreateOrderRequest = components["schemas"]["CreateOrderRequest"];
export type CreateOrderResponse = components["schemas"]["CreateOrderResponse"];
export type OrderSummary = components["schemas"]["OrderSummary"];
export type MyOrdersResponse = components["schemas"]["MyOrdersResponse"];
export type TrackOrdersRequest = components["schemas"]["TrackOrdersRequest"];
export type TrackOrdersResponse = components["schemas"]["TrackOrdersResponse"];

export type ErrorResponse = components["schemas"]["Error"];

// Spec'da e'lon qilingan sarlavha nomi (Telegram initData).
const TG_HEADER: keyof NonNullable<operations["getMyOrders"]["parameters"]["header"]> =
  "X-Telegram-Init-Data";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, init);
  if (!res.ok) {
    let message = `So'rov muvaffaqiyatsiz (${res.status})`;
    try {
      const body = (await res.json()) as ErrorResponse;
      if (body?.error) message = body.error;
    } catch {
      /* JSON emas */
    }
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as T;
}

const tgHeaders = (initData?: string): HeadersInit | undefined =>
  initData ? { [TG_HEADER]: initData } : undefined;

/** GET /menu — menyu va do'kon ma'lumotlari */
export function getMenu(): Promise<MenuResponse> {
  return request<MenuResponse>("/menu");
}

/** POST /orders — buyurtma berish */
export function createOrder(
  body: CreateOrderRequest,
  initData?: string,
): Promise<CreateOrderResponse> {
  return request<CreateOrderResponse>("/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...tgHeaders(initData) },
    body: JSON.stringify(body),
  });
}

/** GET /orders/mine — Telegram mijozining buyurtmalari va profili */
export function getMyOrders(initData: string): Promise<MyOrdersResponse> {
  return request<MyOrdersResponse>("/orders/mine", { headers: tgHeaders(initData) });
}

/** POST /orders/track — saytdan berilgan buyurtmalar holati */
export function trackOrders(body: TrackOrdersRequest): Promise<TrackOrdersResponse> {
  return request<TrackOrdersResponse>("/orders/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** POST /ai/order — erkin matndan buyurtma qoralamasi (AI yordamchi) */
export async function aiOrder(text: string): Promise<OrderDraft> {
  const { draft } = await request<{ draft: OrderDraft }>("/ai/order", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  return draft;
}
