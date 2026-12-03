"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Button, inputCls, Label } from "@/components/admin/ui";

export default function QrPage() {
  const [count, setCount] = useState(10);
  const [shop, setShop] = useState("GoGo Pizza");
  const [menuUrl, setMenuUrl] = useState("");
  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const url = `${window.location.origin}/app`;
    setMenuUrl(url);
    QRCode.toString(url, { type: "svg", margin: 1, width: 240, errorCorrectionLevel: "M" })
      .then(setSvg)
      .catch(() => setError("QR kod yaratilmadi"));
    fetch("/api/menu")
      .then((r) => r.json())
      .then((d) => d?.shop?.name && setShop(d.shop.name as string))
      .catch(() => {});
  }, []);

  const tables = Array.from({ length: Math.max(1, Math.min(count || 1, 60)) }, (_, i) => i + 1);

  return (
    <div>
      <style>{`@media print {
        .qr-cards { grid-template-columns: repeat(2, 1fr) !important; gap: 12px !important; }
        .qr-card { break-inside: avoid; box-shadow: none !important; }
      }`}</style>

      <div className="no-print print:hidden">
        <h1 className="mb-2 text-2xl font-extrabold">Stol QR kodlari</h1>
        <p className="mb-5 max-w-xl text-sm text-muted">
          Har bir stolga qo&apos;yish uchun QR kod. Mijoz telefon kamerasi bilan skanerlasa, menyu brauzerda ochiladi va buyurtma bera oladi.
        </p>

        <div className="mb-6 flex flex-wrap items-end gap-3">
          <div className="w-40">
            <Label text="Stollar soni">
              <input
                type="number"
                min={1}
                max={60}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className={inputCls}
              />
            </Label>
          </div>
          <Button onClick={() => window.print()}>🖨 Chop etish</Button>
        </div>

        {error && <p className="mb-4 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{error}</p>}
        <p className="mb-4 break-all text-xs text-muted">Manzil: {menuUrl}</p>
      </div>

      <div className="qr-cards grid grid-cols-2 gap-4 sm:grid-cols-3">
        {tables.map((n) => (
          <div key={n} className="qr-card flex flex-col items-center rounded-2xl border border-line bg-white p-4 text-center text-black">
            <div className="text-sm font-extrabold">{shop}</div>
            <div className="mb-2 text-xs font-semibold text-neutral-500">Stol #{n}</div>
            <div
              className="h-40 w-40 [&_svg]:h-full [&_svg]:w-full"
              // QR SVG — ishonchli manbadan (qrcode kutubxonasi) yaratilgan
              dangerouslySetInnerHTML={{ __html: svg }}
            />
            <div className="mt-2 text-xs font-semibold text-neutral-700">Skanerlab menyuni oching</div>
          </div>
        ))}
      </div>
    </div>
  );
}
