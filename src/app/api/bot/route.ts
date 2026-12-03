import { webhookCallback } from "grammy";
import { getBot } from "@/lib/bot";

export const dynamic = "force-dynamic";

let handler: ((req: Request) => Promise<Response>) | null = null;

export async function POST(req: Request) {
  handler ??= webhookCallback(getBot(), "std/http", {
    secretToken: process.env.BOT_WEBHOOK_SECRET,
  });
  return handler(req);
}
