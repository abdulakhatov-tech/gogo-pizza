"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const NAV = [
  { href: "/admin", label: "Buyurtmalar", icon: "🧾" },
  { href: "/admin/menu", label: "Menyu", icon: "🍕" },
  { href: "/admin/stats", label: "Statistika", icon: "📊" },
  { href: "/admin/settings", label: "Sozlamalar", icon: "⚙️" },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  if (path === "/admin/login") return <div className="min-h-dvh bg-ink text-white">{children}</div>;

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
  };

  return (
    <div className="min-h-dvh bg-ink pb-20 text-white md:pb-0 md:pl-56">
      {/* Kompyuter: chap panel */}
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r border-line bg-card p-4 md:flex">
        <div className="mb-6 flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="h-10 w-10 rounded-full" />
          <div className="text-sm font-extrabold leading-tight">GoGo Pizza<div className="text-xs font-normal text-muted">Admin panel</div></div>
        </div>
        <nav className="space-y-1">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${path === n.href ? "bg-brand/15 text-brand" : "text-muted hover:bg-card-2"}`}>
              <span>{n.icon}</span>{n.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-1">
          <Link href="/" className="block rounded-xl px-3 py-2.5 text-sm text-muted hover:bg-card-2">🌐 Saytga o&apos;tish</Link>
          <button onClick={logout} className="w-full rounded-xl px-3 py-2.5 text-left text-sm text-muted hover:bg-card-2">↪ Chiqish</button>
        </div>
      </aside>

      {/* Telefon: yuqori panel */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-card px-4 py-3 md:hidden">
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="h-8 w-8 rounded-full" />
          <span className="text-sm font-extrabold">GoGo Pizza <span className="font-normal text-muted">Admin</span></span>
        </div>
        <Link href="/" className="rounded-lg bg-card-2 px-3 py-1.5 text-xs font-semibold text-muted" aria-label="Saytga o'tish">🌐 Sayt</Link>
      </header>

      <main className="mx-auto max-w-5xl p-4 md:p-8">{children}</main>

      {/* Telefon: pastki menyu */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-card md:hidden">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`flex flex-col items-center py-2 text-[11px] font-semibold ${path === n.href ? "text-brand" : "text-muted"}`}>
            <span className="text-lg">{n.icon}</span>{n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
