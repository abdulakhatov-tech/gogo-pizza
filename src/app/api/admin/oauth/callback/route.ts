import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminCookieOptions, createAdminToken } from "@/lib/admin-auth";
import { entraConfig, exchangeCode, mapRole, resolveRedirectUri, verifyIdToken } from "@/lib/entra";

export const dynamic = "force-dynamic";

const OAUTH_COOKIES = ["gg_oauth_v", "gg_oauth_s", "gg_oauth_n"];

function loginRedirect(origin: string, error: string) {
  return NextResponse.redirect(new URL(`/admin/login?error=${error}`, origin));
}

/** Entra'dan qaytgan `code`'ni token'ga almashtiradi, tekshiradi, admin cookie beradi. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;
  const cfg = entraConfig();
  if (!cfg) return loginRedirect(origin, "entra_off");

  // Entra xatolik qaytargan bo'lsa
  if (url.searchParams.get("error")) return loginRedirect(origin, "entra");

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  // State (CSRF) tekshiruvi — cookie'dagi bilan mos kelishi shart
  const cookieState = req.headers.get("cookie")?.match(/gg_oauth_s=([^;]+)/)?.[1];
  const verifier = req.headers.get("cookie")?.match(/gg_oauth_v=([^;]+)/)?.[1];
  const nonce = req.headers.get("cookie")?.match(/gg_oauth_n=([^;]+)/)?.[1];

  if (!code || !state || !cookieState || state !== cookieState || !verifier) {
    return loginRedirect(origin, "state");
  }

  try {
    const { id_token } = await exchangeCode(cfg, {
      code,
      redirectUri: resolveRedirectUri(cfg, req),
      verifier: decodeURIComponent(verifier),
    });
    const claims = await verifyIdToken(cfg, id_token);
    if (nonce && claims.nonce && claims.nonce !== decodeURIComponent(nonce)) {
      return loginRedirect(origin, "nonce");
    }

    const role = mapRole(cfg, claims);
    if (!role) return loginRedirect(origin, "no_role");

    const res = NextResponse.redirect(new URL("/admin", origin));
    res.cookies.set(ADMIN_COOKIE, await createAdminToken(role), adminCookieOptions);
    // Vaqtinchalik oauth cookie'larni tozalaymiz
    for (const c of OAUTH_COOKIES) res.cookies.set(c, "", { path: "/", maxAge: 0 });
    return res;
  } catch (e) {
    console.error("Entra OAuth callback error:", e);
    return loginRedirect(origin, "oauth");
  }
}
