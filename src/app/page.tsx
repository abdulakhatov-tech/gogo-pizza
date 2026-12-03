import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-ink p-6 text-center text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="GoGo Pizza" className="h-40 w-40 rounded-full" />
      <h1 className="text-3xl font-extrabold">GoGo Pizza Zafarobod</h1>
      <p className="text-gold">Hot • Fresh • Delicious</p>
      <div className="flex gap-3">
        <Link href="/app" className="rounded-full bg-brand px-6 py-3 font-semibold">🍕 Menyu</Link>
        <Link href="/admin" className="rounded-full bg-card-2 px-6 py-3 font-semibold">Admin</Link>
      </div>
    </main>
  );
}
