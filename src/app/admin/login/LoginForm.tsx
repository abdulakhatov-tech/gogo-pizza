"use client";

import { useState } from "react";
import { Button, ErrorText, inputCls, Select } from "@/components/admin/ui";
import { ROLE_LABELS, ROLES } from "@/lib/roles";

const OAUTH_ERRORS: Record<string, string> = {
  entra_off: "Microsoft login sozlanmagan.",
  entra: "Microsoft tomonida xatolik yuz berdi.",
  state: "Sessiya eskirdi. Qayta urinib ko'ring.",
  nonce: "Xavfsizlik tekshiruvi o'tmadi.",
  no_role: "Sizda admin huquqi yo'q.",
  oauth: "Kirishda xatolik yuz berdi.",
};

export default function LoginForm({
  entraEnabled,
  oauthError,
}: {
  entraEnabled: boolean;
  oauthError?: string;
}) {
  const [role, setRole] = useState<string>("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(oauthError ? (OAUTH_ERRORS[oauthError] ?? "Kirishda xatolik.") : "");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role, password }),
    });
    setLoading(false);
    // To'liq navigatsiya — server layout yangi rol cookie'si bilan qayta render qilsin
    if (res.ok) window.location.href = "/admin";
    else setError((await res.json().catch(() => ({}))).error ?? "Xatolik");
  };

  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-3xl border border-line bg-card p-6">
        <div className="flex flex-col items-center gap-2 pb-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-sm.png" width="256" height="256" alt="" className="h-20 w-20 rounded-full" />
          <h1 className="text-xl font-extrabold">Admin panel</h1>
        </div>

        {entraEnabled && (
          <>
            <a
              href="/api/admin/oauth/login"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-ink py-3 text-sm font-semibold text-white transition hover:border-white/40"
            >
              <span aria-hidden>🪟</span> Microsoft bilan kirish
            </a>
            <div className="flex items-center gap-3 text-xs text-muted">
              <span className="h-px flex-1 bg-line" /> yoki parol bilan <span className="h-px flex-1 bg-line" />
            </div>
          </>
        )}

        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">Rol</span>
          <Select value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLES.map((r) => (
              <option key={r} value={r} className="bg-ink text-white">{ROLE_LABELS[r]}</option>
            ))}
          </Select>
        </label>
        <div>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Parol" className={inputCls} />
          <p className="mt-1.5 text-xs text-muted">Har rolning o&apos;z paroli bor — tanlangan rolga mos parolni kiriting.</p>
        </div>
        <ErrorText text={error} />
        <Button disabled={loading || !password} className="w-full">{loading ? "Tekshirilmoqda..." : "Kirish"}</Button>
      </form>
    </div>
  );
}
