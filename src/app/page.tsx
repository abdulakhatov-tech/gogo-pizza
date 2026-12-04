import Link from "next/link";
import { connectDB } from "@/lib/db";
import { Category, getSettings, Product } from "@/lib/models";
import { productImage } from "@/lib/img";
import { discountedPrice, som } from "@/lib/format";

export const dynamic = "force-dynamic";

interface PopularItem { id: string; name: string; price: number; image: string | null; emoji: string; discountPercent: number }

async function loadPopular(): Promise<PopularItem[]> {
  try {
    await connectDB();
    const [cats, products] = await Promise.all([
      Category.find({ active: true }).lean(),
      Product.find({ available: true }).sort({ sort: 1, createdAt: 1 }).lean(),
    ]);
    const emojiByCat = new Map(cats.map((c) => [String(c._id), c.emoji]));
    const items = products.map((p) => ({
      id: String(p._id),
      name: p.name,
      price: Math.min(...p.sizes.map((s) => s.price)),
      image: productImage({ imageUrl: p.imageUrl, imageId: p.imageId ? String(p.imageId) : null }, 600),
      emoji: emojiByCat.get(String(p.categoryId)) ?? "🍕",
      discountPercent: p.discountPercent ?? 0,
    }));
    // Rasmli mahsulotlar oldinga — ko'rinishi chiroyliroq bo'ladi; eng ko'pi 6 ta
    items.sort((a, b) => (a.image ? 0 : 1) - (b.image ? 0 : 1));
    return items.slice(0, 6);
  } catch {
    return [];
  }
}

// Instagram qiymatini to'liq havolaga aylantiramiz (bo'sh bo'lsa — yashiriladi)
function instagramUrl(v: string | null | undefined): string | null {
  const t = (v ?? "").trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) return t;
  return `https://instagram.com/${t.replace(/^@/, "")}`;
}

const DEFAULTS = {
  shopName: "GoGo Pizza Zafarobod",
  slogan: "Hot • Fresh • Delicious",
  phone: "+998 93 051 16 21",
  address: "Zafarobod",
  workHours: "10:00 – 23:00",
  isOpen: true,
  instagram: "",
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
      instagram: s.instagram ?? DEFAULTS.instagram,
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

const STEPS = [
  { n: 1, icon: "🍕", title: "Tanlang", text: "Menyudan yoqtirgan taomlaringizni savatga qo'shing." },
  { n: 2, icon: "📝", title: "Ma'lumot qoldiring", text: "Ism, telefon va manzilingizni kiriting." },
  { n: 3, icon: "🚗", title: "Qabul qiling", text: "Biz tayyorlab, eshigingizgacha yetkazamiz." },
];

export default async function Home() {
  const [shop, popular] = await Promise.all([loadShop(), loadPopular()]);
  const botUsername = process.env.BOT_USERNAME?.replace(/^@/, "") || null;
  const telHref = `tel:${shop.phone.replace(/[^\d+]/g, "")}`;
  const igUrl = instagramUrl(shop.instagram);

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

      {/* Mashhur taomlar — menyudan avtomatik */}
      {popular.length > 0 && (
        <section className="mx-auto max-w-6xl px-6 pb-2 pt-2">
          <div className="mb-4 flex items-end justify-between gap-3">
            <h2 className="text-2xl font-extrabold md:text-3xl">🔥 Mashhur taomlar</h2>
            <Link href="/app" className="shrink-0 text-sm font-semibold text-brand hover:text-brand-dark">Barchasi →</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-6">
            {popular.map((p) => (
              <Link
                key={p.id}
                href="/app"
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-sm transition duration-200 hover:-translate-y-1 hover:border-brand/40 hover:shadow-xl hover:shadow-black/40"
              >
                <div className="relative overflow-hidden">
                  {p.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image} alt={p.name} className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-[1.06]" />
                  ) : (
                    <div className="placeholder-food flex aspect-square w-full items-center justify-center">
                      <span className="select-none text-5xl drop-shadow-[0_8px_16px_rgba(0,0,0,0.55)]">{p.emoji}</span>
                    </div>
                  )}
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-80" />
                  {p.discountPercent > 0 && (
                    <span className="absolute right-2 top-2 rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-extrabold shadow-md shadow-red-500/40">−{p.discountPercent}%</span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-2.5">
                  <h3 className="line-clamp-2 text-sm font-bold leading-tight">{p.name}</h3>
                  {p.discountPercent > 0 ? (
                    <span className="mt-auto flex flex-col pt-2 leading-tight">
                      <span className="text-[11px] text-muted line-through">{som(p.price)}</span>
                      <span className="text-[15px] font-extrabold text-gold">{som(discountedPrice(p.price, p.discountPercent))}</span>
                    </span>
                  ) : (
                    <span className="mt-auto pt-2 text-[15px] font-extrabold text-gold">{som(p.price)}</span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Qanday buyurtma beraman — 3 qadam */}
      <section className="mx-auto max-w-5xl px-6 pb-4 pt-8">
        <h2 className="mb-4 text-center text-xl font-extrabold md:text-2xl">Qanday buyurtma beraman?</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="relative rounded-2xl border border-line bg-card p-5 text-center">
              <span className="absolute -top-3 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full bg-brand text-sm font-extrabold shadow-md shadow-brand/30">{s.n}</span>
              <div className="mt-2 text-3xl">{s.icon}</div>
              <h3 className="mt-2 text-base font-bold">{s.title}</h3>
              <p className="mt-1 text-sm text-muted">{s.text}</p>
            </div>
          ))}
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
      <section className="mx-auto max-w-5xl px-6 pb-16 pt-10 md:pb-24">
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
        <div className="mb-4 flex items-center justify-center gap-3">
          {botUsername && (
            <a href={`https://t.me/${botUsername}`} target="_blank" rel="noopener noreferrer"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-muted transition hover:-translate-y-0.5 hover:border-brand/40 hover:text-brand" aria-label="Telegram" title="Telegram">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>
            </a>
          )}
          {igUrl && (
            <a href={igUrl} target="_blank" rel="noopener noreferrer"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-muted transition hover:-translate-y-0.5 hover:border-brand/40 hover:text-brand" aria-label="Instagram" title="Instagram">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" ry="5" />
                <circle cx="12" cy="12" r="3.8" />
                <circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" stroke="none" />
              </svg>
            </a>
          )}
          <a href={telHref}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-muted transition hover:-translate-y-0.5 hover:border-brand/40 hover:text-brand" aria-label="Telefon" title="Telefon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
          </a>
        </div>
        <p>© {new Date().getFullYear()} {shop.shopName}</p>
        <Link href="/admin" className="mt-2 inline-block text-muted/70 transition hover:text-muted">
          Xodimlar kirishi →
        </Link>
      </footer>
    </main>
  );
}
