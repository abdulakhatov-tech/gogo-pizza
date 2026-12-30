// Microsoft Entra ID (Azure AD) OAuth 2.0 / OIDC — Authorization Code + PKCE.
//
// Oqim:
//   1) /api/admin/oauth/login  → PKCE (verifier+challenge), state, nonce yaratadi,
//      ularni qisqa muddatli cookie'ga yozib, Entra authorize sahifasiga yo'naltiradi.
//   2) Mijoz Microsoft'da kiradi → Entra bizni redirect_uri'ga `code` bilan qaytaradi.
//   3) /api/admin/oauth/callback → code'ni token'ga almashtiradi (verifier bilan),
//      id_token'ni Entra JWKS orqali tekshiradi (iss/aud/nonce), rolni aniqlaydi.
//
// Sir (client_secret) ixtiyoriy: public client'da faqat PKCE yetadi; Entra "web"
// ilovasi uchun secret qo'shiladi.

import { createRemoteJWKSet, jwtVerify } from "jose";
import { createHash, randomBytes } from "node:crypto";
import { isRole, type Role } from "./roles";

const authority = (tenantId: string) => `https://login.microsoftonline.com/${tenantId}`;
const SCOPE = "openid profile email";

export interface EntraConfig {
  tenantId: string;
  clientId: string;
  clientSecret?: string;
  redirectUri?: string;
  defaultRole: Role;
}

export function entraConfig(): EntraConfig | null {
  const tenantId = process.env.AZURE_AD_TENANT_ID;
  const clientId = process.env.AZURE_AD_CLIENT_ID;
  if (!tenantId || !clientId) return null;
  const dr = process.env.AZURE_AD_DEFAULT_ROLE;
  return {
    tenantId,
    clientId,
    clientSecret: process.env.AZURE_AD_CLIENT_SECRET || undefined,
    redirectUri: process.env.AZURE_AD_REDIRECT_URI || undefined,
    defaultRole: isRole(dr) ? dr : "admin",
  };
}

export const isEntraConfigured = (): boolean => entraConfig() !== null;

// ---------- PKCE ----------
const b64url = (buf: Buffer) => buf.toString("base64url");

export function createPkce(): { verifier: string; challenge: string } {
  const verifier = b64url(randomBytes(32));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}

export const randomToken = (): string => b64url(randomBytes(16));

/** redirect_uri — authorize va token almashinuvida AYNAN bir xil bo'lishi shart. */
export function resolveRedirectUri(cfg: EntraConfig, req: Request): string {
  if (cfg.redirectUri) return cfg.redirectUri;
  return `${new URL(req.url).origin}/api/admin/oauth/callback`;
}

export function authorizeUrl(
  cfg: EntraConfig,
  args: { redirectUri: string; state: string; nonce: string; challenge: string },
): string {
  const p = new URLSearchParams({
    client_id: cfg.clientId,
    response_type: "code",
    redirect_uri: args.redirectUri,
    response_mode: "query",
    scope: SCOPE,
    state: args.state,
    nonce: args.nonce,
    code_challenge: args.challenge,
    code_challenge_method: "S256",
  });
  return `${authority(cfg.tenantId)}/oauth2/v2.0/authorize?${p.toString()}`;
}

export async function exchangeCode(
  cfg: EntraConfig,
  args: { code: string; redirectUri: string; verifier: string },
): Promise<{ id_token: string; access_token?: string }> {
  const body = new URLSearchParams({
    client_id: cfg.clientId,
    grant_type: "authorization_code",
    code: args.code,
    redirect_uri: args.redirectUri,
    code_verifier: args.verifier,
    scope: SCOPE,
  });
  if (cfg.clientSecret) body.set("client_secret", cfg.clientSecret);

  const res = await fetch(`${authority(cfg.tenantId)}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Token almashinuvi muvaffaqiyatsiz (${res.status}) ${detail.slice(0, 200)}`);
  }
  return res.json();
}

// JWKS tenant bo'yicha keshlanadi (har tekshiruvda qayta yuklamaymiz).
const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
function jwksFor(tenantId: string) {
  let j = jwksCache.get(tenantId);
  if (!j) {
    j = createRemoteJWKSet(new URL(`${authority(tenantId)}/discovery/v2.0/keys`));
    jwksCache.set(tenantId, j);
  }
  return j;
}

export interface EntraClaims {
  roles?: string[];
  groups?: string[];
  preferred_username?: string;
  name?: string;
  nonce?: string;
}

/** id_token'ni Entra JWKS bilan tekshiradi: imzo + iss + aud. */
export async function verifyIdToken(cfg: EntraConfig, idToken: string): Promise<EntraClaims> {
  const { payload } = await jwtVerify(idToken, jwksFor(cfg.tenantId), {
    issuer: `${authority(cfg.tenantId)}/v2.0`,
    audience: cfg.clientId,
  });
  return payload as EntraClaims;
}

/**
 * Entra app-rol yoki guruh da'volarini ichki rolga map qiladi.
 * `roles`/`groups` ichida "owner"/"superadmin"/"admin" qidiriladi;
 * topilmasa — sozlangan default rol (AZURE_AD_DEFAULT_ROLE).
 */
export function mapRole(cfg: EntraConfig, claims: EntraClaims): Role | null {
  const values = [...(claims.roles ?? []), ...(claims.groups ?? [])].map((s) => String(s).toLowerCase());
  if (values.includes("owner")) return "owner";
  if (values.includes("superadmin")) return "superadmin";
  if (values.includes("admin")) return "admin";
  return cfg.defaultRole;
}
