import { NextResponse } from "next/server";
import { authorizeUrl, createPkce, entraConfig, randomToken, resolveRedirectUri } from "@/lib/entra";

export const dynamic = "force-dynamic";

const shortCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 600, // 10 daqiqa — login oqimi uchun yetarli
};

/** OAuth login boshlanishi: PKCE + state + nonce yaratadi, Entra'ga yo'naltiradi. */
export async function GET(req: Request) {
  const cfg = entraConfig();
  if (!cfg) {
    return NextResponse.redirect(new URL("/admin/login?error=entra_off", new URL(req.url).origin));
  }

  const { verifier, challenge } = createPkce();
  const state = randomToken();
  const nonce = randomToken();
  const redirectUri = resolveRedirectUri(cfg, req);

  const res = NextResponse.redirect(authorizeUrl(cfg, { redirectUri, state, nonce, challenge }));
  res.cookies.set("gg_oauth_v", verifier, shortCookie);
  res.cookies.set("gg_oauth_s", state, shortCookie);
  res.cookies.set("gg_oauth_n", nonce, shortCookie);
  return res;
}
