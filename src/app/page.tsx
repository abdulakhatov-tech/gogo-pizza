import Link from "next/link";
import { connectDB } from "@/lib/db";
import { getSettings } from "@/lib/models";

export const dynamic = "force-dynamic";

const DEFAULTS = {
  shopName: "GoGo Pizza Zafarobod",
  slogan: "Hot • Fresh • Delicious",
  phone: "+998 93 051 16 21",
  address: "Zafarobod",
  workHours: "10:00 – 23:00",
  isOpen: true,
};

async function loadShop() {
  try {
    await connectDB();
    const s = await getSettings();
    return {
      shopName: s.shopName ?? DEFAULTS.shopName,
      slogan: s.slogan ?? DEFAULTS.slogan,
      phone: s.phone ?? DEFAULTS.phone,
      address: s.address ?? DEFAULTS.address,
      workHours: s.workHours ?? DEFAULTS.workHours,
      isOpen: s.isOpen ?? DEFAULTS.isOpen,
    };
  } catch {
    return DEFAULTS;
  }
}

const FEATURES = [
  { icon: "🚗", title: "Yetkazib berish", text: "Zafarobod bo'ylab tez va ishonchli yetkazamiz." },
  { icon: "🔥", title: "Issiq va yangi", text: "Har bir pitsa buyurtmadan keyin tayyorlanadi." },
  { icon: "⚡", title: "Bir necha bosishda", text: "Menyudan tanlang, raqamingizni qoldiring — tamom." },
];

export default async function Home() {
  const shop = await loadShop();
  const botUsername = process.env.BOT_USERNAME?.replace(/^@/, "") || null;
  const telHref = `tel:${shop.phone.replace(/[^\d+]/g, "")}`;

  return (
    <main className="flex min-h-dvh flex-col bg-ink text-white">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_80%_at_50%_-10%,rgba(255,107,0,0.25),transparent_70%)]" />
        <div className="pointer-events-none absolute -left-24 top-40 h-72 w-72 rounded-full bg-brand/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 top-20 h-72 w-72 rounded-full bg-gold/10 blur-3xl" />
        <span className="animate-float pointer-events-none absolute left-[7%] top-24 hidden select-none text-5xl opacity-20 md:block">🍕</span>
        <span className="animate-float pointer-events-none absolute right-[9%] top-40 hidden select-none text-4xl opacity-20 md:block" style={{ animationDelay: "1.6s" }}>🍔</span>
        <span className="animate-float pointer-events-none absolute left-[16%] bottom-16 hidden select-none text-3xl opacity-15 lg:block" style={{ animationDelay: "3s" }}>🌯</span>

        <div className="relative mx-auto flex max-w-3xl flex-col items-center px-6 pb-14 pt-16 text-center md:pt-24">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt={shop.shopName} className="h-28 w-28 rounded-full ring-4 ring-brand/40 md:h-32 md:w-32" />

          <span
            className={`mt-6 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
              shop.isOpen ? "bg-green-500/15 text-green-300" : "bg-red-500/15 text-red-300"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${shop.isOpen ? "bg-green-400" : "bg-red-400"}`} />
            {shop.isOpen ? "Hozir ochiq" : "Hozir yopiq"} · {shop.workHours}
          </span>

          <h1 className="mt-5 bg-gradient-to-b from-white to-white/70 bg-clip-text text-4xl font-extrabold leading-tight text-transparent md:text-6xl">
            {shop.shopName}
          </h1>
          <p className="mt-3 text-base font-semibold tracking-wide text-gold md:text-lg">{shop.slogan}</p>
          <p className="mt-4 max-w-md text-sm text-muted md:text-base">
            Mazali pitsa va fast food. Onlayn buyurtma bering — Telegramsiz ham, to&apos;g&apos;ridan-to&apos;g&apos;ri saytdan.
          </p>

          <div className="mt-8 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row">
            <Link
              href="/app"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand px-8 py-4 text-base font-bold shadow-lg shadow-brand/30 transition hover:bg-brand-dark active:scale-95 sm:w-auto"
            >
              🍕 Menyu va buyurtma
            </Link>
            {botUsername && (
              <a
                href={`https://t.me/${botUsername}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-2xl px-8 py-4 text-base font-bold text-white transition active:scale-95 sm:w-auto"
                style={{ backgroundColor: "#2AABEE" }}
              >
                ✈️ Telegram bot
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-5xl px-6 pb-4">
        <div className="grid gap-4 sm:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="group rounded-2xl border border-line bg-card p-5 text-center transition duration-200 hover:-translate-y-1 hover:border-brand/40 hover:shadow-xl hover:shadow-black/30 sm:text-left">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-2xl sm:mx-0">{f.icon}</div>
              <h3 className="mt-3 text-base font-bold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Contact band */}
      <section className="mx-auto max-w-5xl px-6 py-10">
        <div className="grid gap-4 rounded-3xl border border-line bg-card p-6 sm:grid-cols-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-muted">Ish vaqti</div>
            <div className="mt-1 font-bold">🕙 {shop.workHours}</div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-muted">Telefon</div>
            <a href={telHref} className="mt-1 block font-bold text-brand">📞 {shop.phone}</a>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-muted">Manzil</div>
            <div className="mt-1 font-bold">📍 {shop.address}</div>
          </div>
        </div>

        <div className="mt-8 flex justify-center">
          <Link
            href="/app"
            className="rounded-2xl bg-brand px-8 py-4 text-base font-bold shadow-lg shadow-brand/30 transition hover:bg-brand-dark active:scale-95"
          >
            🍕 Hoziroq buyurtma berish
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-line px-6 py-8 text-center text-xs text-muted">
        <p>© {new Date().getFullYear()} {shop.shopName}</p>
        <Link href="/admin" className="mt-2 inline-block text-muted/70 transition hover:text-muted">
          Xodimlar kirishi →
        </Link>
      </footer>
    </main>
  );
}
