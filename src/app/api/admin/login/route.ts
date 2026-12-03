import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { ADMIN_COOKIE, adminCookieOptions, createAdminToken } from "@/lib/admin-auth";

const hash = (s: string) => createHash("sha256").update(s).digest();

export async function POST(req: Request) {
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return NextResponse.json({ error: "ADMIN_PASSWORD sozlanmagan" }, { status: 500 });
  // Parolni taxmin qilishni sekinlashtirish
  await new Promise((r) => setTimeout(r, 400));
  if (!password || !timingSafeEqual(hash(password), hash(expected))) {
    return NextResponse.json({ error: "Parol noto'g'ri" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, await createAdminToken(), adminCookieOptions);
  return res;
}
