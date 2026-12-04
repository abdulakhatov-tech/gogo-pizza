"use client";

import { useEffect, useState } from "react";
import { api } from "@/components/admin/api";
import { Button, Card, ErrorText, inputCls, Label, Toggle } from "@/components/admin/ui";

interface Settings {
  shopName: string; slogan: string; phone: string; address: string; workHours: string;
  deliveryFee: number; minOrder: number; isOpen: boolean; instagram: string; adminChatId: number | null;
}

export default function SettingsPage() {
  const [s, setS] = useState<Settings | null>(null);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [setupMsg, setSetupMsg] = useState("");

  useEffect(() => { api<{ settings: Settings }>("/api/admin/settings").then((d) => setS(d.settings)).catch((e) => setError(e.message)); }, []);
  if (!s) return <p className="text-muted">{error || "Yuklanmoqda..."}</p>;

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v });

  const save = async (patch?: Partial<Settings>) => {
    setMsg(""); setError("");
    try {
      const { settings } = await api<{ settings: Settings }>("/api/admin/settings", {
        method: "PATCH",
        json: patch ?? {
          shopName: s.shopName, slogan: s.slogan, phone: s.phone, address: s.address, workHours: s.workHours,
          deliveryFee: Number(s.deliveryFee) || 0, minOrder: Number(s.minOrder) || 0, isOpen: s.isOpen,
          instagram: s.instagram ?? "", adminChatId: s.adminChatId ? Number(s.adminChatId) : null,
        },
      });
      setS(settings);
      setMsg("✅ Saqlandi");
    } catch (e) { setError((e as Error).message); }
  };

  const setup = async () => {
    setSetupMsg("Ulanmoqda...");
    try {
      const r = await api<{ webhook: string; bot: string | null; menuWarning: string | null }>("/api/admin/setup", { method: "POST" });
      let msg = `✅ Bot ulandi${r.bot ? `: @${r.bot}` : ""}`;
      if (r.menuWarning) {
        msg += `\n⚠️ Telegramdagi "Menyu" tugmasi (Mini App) o'rnatilmadi: ${r.menuWarning}. Vaqtincha oddiy menyu qoldirildi.`;
      }
      setSetupMsg(msg);
    } catch (e) { setSetupMsg(`❌ ${(e as Error).message}`); }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Sozlamalar</h1>

      <Card className="flex items-center justify-between">
        <div>
          <div className="font-bold">{s.isOpen ? "🟢 Buyurtma qabul qilinmoqda" : "🔴 Do'kon yopiq"}</div>
          <div className="text-sm text-muted">Yopiq bo&apos;lsa, mijozlar menyuni ko&apos;radi, lekin buyurtma bera olmaydi</div>
        </div>
        <Toggle checked={s.isOpen} onChange={(v) => { set("isOpen", v); save({ isOpen: v }); }} />
      </Card>

      <Card className="space-y-4">
        <h2 className="font-bold">Do&apos;kon ma&apos;lumotlari</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Label text="Nomi"><input value={s.shopName} onChange={(e) => set("shopName", e.target.value)} className={inputCls} /></Label>
          <Label text="Shior"><input value={s.slogan} onChange={(e) => set("slogan", e.target.value)} className={inputCls} /></Label>
          <Label text="Telefon"><input value={s.phone} onChange={(e) => set("phone", e.target.value)} className={inputCls} /></Label>
          <Label text="Ish vaqti"><input value={s.workHours} onChange={(e) => set("workHours", e.target.value)} className={inputCls} /></Label>
          <Label text="Manzil"><input value={s.address} onChange={(e) => set("address", e.target.value)} className={inputCls} /></Label>
          <Label text="Instagram (havola yoki @foydalanuvchi)">
            <input value={s.instagram ?? ""} onChange={(e) => set("instagram", e.target.value)} className={inputCls} placeholder="https://instagram.com/... yoki @nomi" />
          </Label>
          <Label text="Yetkazib berish narxi (so'm)">
            <input value={s.deliveryFee} inputMode="numeric" onChange={(e) => set("deliveryFee", Number(e.target.value.replace(/\D/g, "")))} className={inputCls} />
          </Label>
          <Label text="Minimal buyurtma (so'm, 0 = cheklovsiz)">
            <input value={s.minOrder} inputMode="numeric" onChange={(e) => set("minOrder", Number(e.target.value.replace(/\D/g, "")))} className={inputCls} />
          </Label>
          <Label text="Buyurtmalar guruhi ID (/id)">
            <input value={s.adminChatId ?? ""} onChange={(e) => set("adminChatId", e.target.value ? (Number(e.target.value.replace(/[^\d-]/g, "")) || null) : null)}
              className={inputCls} placeholder="-1001234567890" />
          </Label>
        </div>
        <ErrorText text={error} />
        {msg && <p className="text-sm text-green-300">{msg}</p>}
        <Button onClick={() => save()}>Saqlash</Button>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold">🤖 Telegram bot</h2>
        <p className="text-sm text-muted">
          Saytni serverga joylagandan keyin bir marta bosing: webhook, chat pastidagi &quot;🍕 Menyu&quot; tugmasi va buyruqlar sozlanadi.
        </p>
        <Button variant="ghost" onClick={setup}>Botni ulash</Button>
        {setupMsg && <p className="whitespace-pre-line break-words text-sm">{setupMsg}</p>}
      </Card>
    </div>
  );
}
