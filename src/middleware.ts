import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";
import { roleAtLeast } from "@/lib/roles";

// Faqat owner kira oladigan bo'limlar (statistika + sozlamalar)
const OWNER_ONLY = ["/admin/stats", "/admin/settings", "/api/admin/stats", "/api/admin/settings"];
// Super admin va owner kira oladigan sahifalar (stol QR generatori)
const SUPERADMIN_PAGES = ["/admin/qr"];

const matches = (pathname: string, list: string[]) =>
  list.some((p) => pathname === p || pathname.startsWith(p + "/"));

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  // Login va OAuth oqimi cookie'dan oldin ishlashi kerak — himoyadan ozod
  if (
    pathname === "/admin/login" ||
    pathname === "/api/admin/login" ||
    pathname.startsWith("/api/admin/oauth/")
  ) {
    return NextResponse.next();
  }

  const role = await verifyAdminToken(req.cookies.get(ADMIN_COOKIE)?.value);
  const isApi = pathname.startsWith("/api/");

  if (!role) {
    if (isApi) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.redirect(new URL("/admin/login", req.url));
  }

  const deny = () =>
    isApi
      ? NextResponse.json({ error: "Bu amal uchun ruxsat yo'q" }, { status: 403 })
      : NextResponse.redirect(new URL("/admin", req.url));

  if (matches(pathname, OWNER_ONLY) && role !== "owner") return deny();
  if (matches(pathname, SUPERADMIN_PAGES) && !roleAtLeast(role, "superadmin")) return deny();

  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
