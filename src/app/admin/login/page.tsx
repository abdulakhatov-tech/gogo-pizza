"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, ErrorText, inputCls } from "@/components/admin/ui";

export default function LoginPage() {
  const router = useRouter();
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
      body: JSON.stringify({ password }),
    });
    setLoading(false);
    if (res.ok) router.push("/admin");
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
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Parol" className={inputCls} autoFocus />
        <ErrorText text={error} />
        <Button disabled={loading || !password} className="w-full">{loading ? "Tekshirilmoqda..." : "Kirish"}</Button>
      </form>
    </div>
  );
}
