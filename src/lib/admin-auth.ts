import { SignJWT, jwtVerify } from "jose";
import { isRole, Role } from "./roles";

export const ADMIN_COOKIE = "gg_admin";
const MAX_AGE = 60 * 60 * 24 * 14; // 14 kun

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET kamida 32 belgi bo'lishi kerak");
  return new TextEncoder().encode(s);
}

export async function createAdminToken(role: Role) {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
}

/** Yaroqli token bo'lsa — foydalanuvchi rolini, aks holda null qaytaradi */
export async function verifyAdminToken(token: string | undefined): Promise<Role | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return isRole(payload.role) ? payload.role : null;
  } catch {
    return null;
  }
}

export const adminCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: MAX_AGE,
};
