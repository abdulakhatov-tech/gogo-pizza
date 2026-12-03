import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { ADMIN_COOKIE, adminCookieOptions, createAdminToken } from "@/lib/admin-auth";
import { isRole, Role } from "@/lib/roles";

const hash = (s: string) => createHash("sha256").update(s).digest();

/** Har rol uchun alohida parol. Agar rolniki sozlanmagan bo'lsa — ADMIN_PASSWORD'ga tushadi. */
function passwordFor(role: Role): string | undefined {
  const own =
    role === "owner" ? process.env.OWNER_PASSWORD
    : role === "superadmin" ? process.env.SUPERADMIN_PASSWORD
    : process.env.ADMIN_PASSWORD;
  return own || process.env.ADMIN_PASSWORD;
}

export async function POST(req: Request) {
  const { role, password } = (await req.json().catch(() => ({}))) as { role?: string; password?: string };
  if (!isRole(role)) return NextResponse.json({ error: "Rolni tanlang" }, { status: 400 });

  const expected = passwordFor(role);
  if (!expected) return NextResponse.json({ error: "Parol sozlanmagan (.env)" }, { status: 500 });

  // Parolni taxmin qilishni sekinlashtirish
  await new Promise((r) => setTimeout(r, 400));
  if (!password || !timingSafeEqual(hash(password), hash(expected))) {
    return NextResponse.json({ error: "Parol noto'g'ri" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true, role });
  res.cookies.set(ADMIN_COOKIE, await createAdminToken(role), adminCookieOptions);
  return res;
}
