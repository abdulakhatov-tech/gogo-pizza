import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ZodError } from "zod";
import { connectDB } from "./db";
import { OrderError } from "./orders";
import { ADMIN_COOKIE, verifyAdminToken } from "./admin-auth";
import { Role, roleAtLeast } from "./roles";

/** Ruxsat yetarli emasligida tashlanadi — adminRoute uni 403 qilib qaytaradi */
export class ForbiddenError extends Error {}

/** Joriy foydalanuvchining roli (cookie'dan) */
export async function currentRole(): Promise<Role | null> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  return verifyAdminToken(token);
}

/** Rol kamida `min` bo'lishini talab qiladi, aks holda ForbiddenError */
export async function ensureRole(min: Role): Promise<Role> {
  const role = await currentRole();
  if (!roleAtLeast(role, min)) throw new ForbiddenError("Bu amal uchun ruxsat yo'q");
  return role as Role;
}

/** Admin API handlerlari uchun umumiy o'rash: bazaga ulanish va xatolarni chiroyli qaytarish */
export function adminRoute<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A) => {
    try {
      await connectDB();
      return await fn(...args);
    } catch (e) {
      if (e instanceof ForbiddenError) return NextResponse.json({ error: e.message }, { status: 403 });
      if (e instanceof ZodError) return NextResponse.json({ error: e.issues[0]?.message ?? "Noto'g'ri ma'lumot" }, { status: 400 });
      if (e instanceof OrderError) return NextResponse.json({ error: e.message }, { status: 400 });
      console.error(e);
      return NextResponse.json({ error: e instanceof Error ? e.message : "Server xatosi" }, { status: 500 });
    }
  };
}
