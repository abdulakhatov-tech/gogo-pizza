import Link from "next/link";

/** Instagram qiymatini to'liq havolaga aylantiradi (@foydalanuvchi yoki to'liq URL). */
function instagramUrl(v: string | null | undefined): string | null {
  const t = (v ?? "").trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) return t;
  return `https://instagram.com/${t.replace(/^@/, "")}`;
}

const iconCls =
  "flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-muted transition hover:-translate-y-0.5 hover:border-brand/40 hover:text-brand";

/** Asosiy sahifa va menyu (/app) sahifasida bir xil ishlatiladigan footer. */
export default function SiteFooter({
  shopName,
  phone,
  botUsername,
  instagram,
  className = "",
}: {
  shopName: string;
  phone: string;
  botUsername?: string | null;
  instagram?: string | null;
  className?: string;
}) {
  const telHref = `tel:${phone.replace(/[^\d+]/g, "")}`;
  const igUrl = instagramUrl(instagram);

  return (
    <footer className={`mt-auto border-t border-line px-6 py-8 text-center text-xs text-muted ${className}`}>
      <div className="mb-4 flex items-center justify-center gap-3">
        {botUsername && (
          <a href={`https://t.me/${botUsername}`} target="_blank" rel="noopener noreferrer" className={iconCls} aria-label="Telegram" title="Telegram">
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>
          </a>
        )}
        {igUrl && (
          <a href={igUrl} target="_blank" rel="noopener noreferrer" className={iconCls} aria-label="Instagram" title="Instagram">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="5" ry="5" />
              <circle cx="12" cy="12" r="3.8" />
              <circle cx="17.3" cy="6.7" r="1.1" fill="currentColor" stroke="none" />
            </svg>
          </a>
        )}
        <a href={telHref} className={iconCls} aria-label="Telefon" title="Telefon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
        </a>
      </div>
      {botUsername && (
        <a
          href={`https://t.me/${botUsername}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mb-3 inline-block text-xs font-semibold text-muted transition hover:text-brand"
        >
          Telegram bot: @{botUsername}
        </a>
      )}
      <p>© {new Date().getFullYear()} {shopName}</p>
      <Link href="/admin" className="mt-2 inline-block text-muted/70 transition hover:text-muted">
        Xodimlar kirishi →
      </Link>
    </footer>
  );
}
