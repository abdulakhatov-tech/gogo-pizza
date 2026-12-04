"use client";

import { useState } from "react";
import { Button, ErrorText, inputCls } from "@/components/admin/ui";
import { ROLE_LABELS, ROLES } from "@/lib/roles";

export default function LoginPage() {
  const [role, setRole] = useState<string>("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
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
    // (aks holda rol almashtirilsa, nav eski rolda qolib ketadi)
    if (res.ok) window.location.href = "/admin";
    else setError((await res.json().catch(() => ({}))).error ?? "Xatolik");
  };

  return (
    <div className="flex min-h-dvh items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-3xl border border-line bg-card p-6">
        <div className="flex flex-col items-center gap-2 pb-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="h-20 w-20 rounded-full" />
          <h1 className="text-xl font-extrabold">Admin panel</h1>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">Rol</span>
          <div className="relative">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className={`${inputCls} cursor-pointer appearance-none pr-10`}
            >
              {ROLES.map((r) => (
                <option key={r} value={r} className="bg-ink text-white">{ROLE_LABELS[r]}</option>
              ))}
            </select>
            <svg
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"
            >
              <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </label>
        <div>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Parol" className={inputCls} autoFocus />
          <p className="mt-1.5 text-xs text-muted">Har rolning o&apos;z paroli bor — tanlangan rolga mos parolni kiriting.</p>
        </div>
        <ErrorText text={error} />
        <Button disabled={loading || !password} className="w-full">{loading ? "Tekshirilmoqda..." : "Kirish"}</Button>
      </form>
    </div>
  );
}
