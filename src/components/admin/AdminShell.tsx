"use client";

import Link from "next/link";
import { createContext, useContext } from "react";
import { usePathname } from "next/navigation";
import { Role, ROLE_LABELS, roleAtLeast } from "@/lib/roles";

const RoleContext = createContext<Role | null>(null);
/** Joriy foydalanuvchi roli (admin sahifalarida ishlatish uchun) */
export const useRole = () => useContext(RoleContext);

const NAV: { href: string; label: string; icon: string; min: Role }[] = [
  { href: "/admin", label: "Buyurtmalar", icon: "🧾", min: "admin" },
  { href: "/admin/menu", label: "Menyu", icon: "🍕", min: "admin" },
  { href: "/admin/qr", label: "Stol QR", icon: "📱", min: "superadmin" },
  { href: "/admin/stats", label: "Statistika", icon: "📊", min: "owner" },
  { href: "/admin/broadcast", label: "E'lon", icon: "📣", min: "owner" },
  { href: "/admin/settings", label: "Sozlamalar", icon: "⚙️", min: "owner" },
];

export default function AdminShell({ role, children }: { role: Role | null; children: React.ReactNode }) {
  const path = usePathname();
  if (path === "/admin/login") return <div className="min-h-dvh bg-ink text-white">{children}</div>;

  const nav = NAV.filter((n) => roleAtLeast(role, n.min));

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    // To'liq navigatsiya — authed layout holati butunlay tozalansin
    window.location.href = "/admin/login";
  };

  return (
    <RoleContext.Provider value={role}>
      <div className="min-h-dvh bg-ink pb-20 text-white md:pb-0 md:pl-56 print:pb-0 print:pl-0">
        {/* Kompyuter: chap panel */}
        <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r border-line bg-card p-4 md:flex print:hidden">
          <div className="mb-6 flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-sm.png" width="256" height="256" alt="" className="h-10 w-10 rounded-full" />
            <div className="text-sm font-extrabold leading-tight">
              GoGo Pizza
              <div className="text-xs font-normal text-muted">{role ? ROLE_LABELS[role] : "Admin panel"}</div>
            </div>
          </div>
          <nav className="space-y-1">
            {nav.map((n) => (
              <Link key={n.href} href={n.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${path === n.href ? "bg-brand/15 text-brand" : "text-muted hover:bg-card-2"}`}>
                <span>{n.icon}</span>{n.label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto space-y-1">
            <Link href="/admin/help" className={`block rounded-xl px-3 py-2.5 text-sm ${path === "/admin/help" ? "bg-brand/15 text-brand" : "text-muted hover:bg-card-2"}`}>📖 Qo&apos;llanma</Link>
            <Link href="/" className="block rounded-xl px-3 py-2.5 text-sm text-muted hover:bg-card-2">🌐 Saytga o&apos;tish</Link>
            <button onClick={logout} className="w-full rounded-xl px-3 py-2.5 text-left text-sm text-muted hover:bg-card-2">↪ Chiqish</button>
          </div>
        </aside>

        {/* Telefon: yuqori panel */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-card px-4 py-3 md:hidden print:hidden">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-sm.png" width="256" height="256" alt="" className="h-8 w-8 rounded-full" />
            <span className="text-sm font-extrabold">GoGo Pizza <span className="font-normal text-muted">{role ? ROLE_LABELS[role] : "Admin"}</span></span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/admin/help" aria-label="Qo'llanma" className={`rounded-lg px-2.5 py-1.5 text-base ${path === "/admin/help" ? "bg-brand/15" : "bg-card-2"}`}>📖</Link>
            <button onClick={logout} className="rounded-lg bg-card-2 px-3 py-1.5 text-xs font-semibold text-muted">↪ Chiqish</button>
          </div>
        </header>

        <main className="mx-auto max-w-5xl p-4 md:p-8 md:pb-20">{children}</main>

        {/* Telefon: pastki menyu */}
        <nav className="fixed inset-x-0 bottom-0 z-40 grid border-t border-line bg-card md:hidden print:hidden"
          style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className={`flex flex-col items-center py-2 text-[11px] font-semibold ${path === n.href ? "text-brand" : "text-muted"}`}>
              <span className="text-lg">{n.icon}</span>{n.label}
            </Link>
          ))}
        </nav>
      </div>
    </RoleContext.Provider>
  );
}
