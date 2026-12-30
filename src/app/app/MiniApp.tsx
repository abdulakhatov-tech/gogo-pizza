"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import { getTg, TgWebApp } from "@/lib/telegram-webapp";
import { discountedPrice, som, STATUS_LABEL } from "@/lib/format";
import {
  getMenu, getMyOrders, createOrder, trackOrders,
  type Shop, type Category, type Product, type OrderSummary, type OrderDraft,
} from "@/lib/api-client";
import AiOrderModal from "./AiOrderModal";

// ---------- Tiplar ----------
// Spec'dan generatsiya qilingan tiplar (`npm run gen:api`) — API bilan doim sinxron.
type CategoryT = Category;
type MyOrder = OrderSummary;
interface CartLine { productId: string; sizeIndex: number; qty: number }
type View = "menu" | "cart" | "checkout" | "done" | "orders";
type Payment = "cash" | "click" | "card";

const CART_KEY = "gg_cart_v1";
const PROFILE_KEY = "gg_profile_v1";
const WEB_ORDERS_KEY = "gg_web_orders_v1";

interface Profile { name?: string; phone?: string; address?: string }
interface WebOrderRef { id: string; token: string }

const loadCart = (): CartLine[] => {
  try { return JSON.parse(localStorage.getItem(CART_KEY) ?? "[]"); } catch { return []; }
};
const saveCart = (c: CartLine[]) => {
  try { localStorage.setItem(CART_KEY, JSON.stringify(c)); } catch { /* storage yo'q bo'lishi mumkin */ }
};

const loadProfile = (): Profile => {
  try { return JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "{}"); } catch { return {}; }
};
const saveProfile = (p: Profile) => {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch { /* storage yo'q bo'lishi mumkin */ }
};
const loadWebOrders = (): WebOrderRef[] => {
  try { return JSON.parse(localStorage.getItem(WEB_ORDERS_KEY) ?? "[]"); } catch { return []; }
};
const saveWebOrder = (ref: WebOrderRef) => {
  try {
    const arr = loadWebOrders().filter((r) => r.id !== ref.id);
    localStorage.setItem(WEB_ORDERS_KEY, JSON.stringify([ref, ...arr].slice(0, 10)));
  } catch { /* storage yo'q bo'lishi mumkin */ }
};

export default function MiniApp() {
  const [tg, setTg] = useState<TgWebApp | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [categories, setCategories] = useState<CategoryT[]>([]);
  const [loadError, setLoadError] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [view, setView] = useState<View>("menu");
  const [aiOpen, setAiOpen] = useState(false);
  const [sheet, setSheet] = useState<{ product: Product; emoji: string } | null>(null);
  const [activeCat, setActiveCat] = useState(""); // "" = Hammasi
  const [onlyDiscount, setOnlyDiscount] = useState(false);
  const [priceBucket, setPriceBucket] = useState(0); // 0 = hamma narx
  const [showPrice, setShowPrice] = useState(false);
  const [search, setSearch] = useState("");
  const [bump, setBump] = useState(0);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Checkout formasi
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+998 ");
  const [type, setType] = useState<"delivery" | "pickup">("delivery");
  const [address, setAddress] = useState("");
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [comment, setComment] = useState("");
  const [payment, setPayment] = useState<Payment>("cash");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [placed, setPlaced] = useState<{ id: string; number: number; total: number; token?: string } | null>(null);
  const [myOrders, setMyOrders] = useState<MyOrder[] | null>(null);
  const [hasWebOrders, setHasWebOrders] = useState(false);

  // ---------- Boshlash ----------
  useEffect(() => {
    const t = getTg();
    setTg(t);
    if (t) {
      t.ready();
      t.expand();
      try { t.setHeaderColor("#0b0b0b"); t.setBackgroundColor("#0b0b0b"); } catch { /* eski versiya */ }
      if (t.initDataUnsafe.user) setName(t.initDataUnsafe.user.first_name);
    }
    setCart(loadCart());

    getMenu()
      .then((d) => {
        setShop(d.shop);
        setCategories(d.categories);
      })
      .catch(() => setLoadError("Menyuni yuklab bo'lmadi. Internetni tekshirib, qayta oching."));

    if (t) {
      getMyOrders(t.initData)
        .then((d) => {
          if (d.profile) {
            if (d.profile.name) setName(d.profile.name);
            if (d.profile.phone) setPhone(d.profile.phone);
            if (d.profile.address) setAddress(d.profile.address);
          }
          if (d.orders) setMyOrders(d.orders);
        })
        .catch(() => {});
    } else {
      // Telegramsiz (brauzerda): oldingi ma'lumotlarni va buyurtmalar bor-yo'qligini localStorage'dan olamiz
      const p = loadProfile();
      if (p.name) setName(p.name);
      if (p.phone) setPhone(p.phone);
      if (p.address) setAddress(p.address);
      setHasWebOrders(loadWebOrders().length > 0);
    }
  }, []);

  useEffect(() => saveCart(cart), [cart]);

  // ---------- Savat hisoblari ----------
  const productById = useMemo(() => {
    const m = new Map<string, Product>();
    categories.forEach((c) => c.products.forEach((p) => m.set(p.id, p)));
    return m;
  }, [categories]);

  const lines = useMemo(
    () =>
      cart
        .map((l) => {
          const p = productById.get(l.productId);
          const size = p?.sizes[l.sizeIndex];
          return p && size ? { ...l, product: p, size, price: discountedPrice(size.price, p.discountPercent) } : null;
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
    [cart, productById],
  );
  const itemsTotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const itemsCount = lines.reduce((s, l) => s + l.qty, 0);
  const deliveryFee = type === "delivery" ? shop?.deliveryFee ?? 0 : 0;
  const total = itemsTotal + deliveryFee;
  const belowMin = !!shop?.minOrder && itemsTotal < shop.minOrder;

  // ---------- Filtrlar (kategoriya + chegirma + narx + qidiruv) ----------
  // Barcha mahsulotlar (kategoriya belgisi bilan) va eng arzon narxi
  const allProducts = useMemo(
    () =>
      categories.flatMap((c) =>
        c.products.map((p) => ({ ...p, catId: c.id, emoji: c.emoji, minPrice: Math.min(...p.sizes.map((s) => s.price)) })),
      ),
    [categories],
  );
  const discountCount = useMemo(() => allProducts.filter((p) => (p.discountPercent ?? 0) > 0).length, [allProducts]);

  // Narx oralig'i chegaralari (ma'lumotdan, 5000 gacha yaxlitlab)
  const { maxP, t1, t2 } = useMemo(() => {
    if (!allProducts.length) return { maxP: 0, t1: 0, t2: 0 };
    const ps = allProducts.map((p) => p.minPrice);
    const lo = Math.min(...ps), hi = Math.max(...ps);
    const r5 = (n: number) => Math.round(n / 5000) * 5000;
    return { maxP: hi, t1: r5(lo + (hi - lo) / 3), t2: r5(lo + (2 * (hi - lo)) / 3) };
  }, [allProducts]);
  const km = (n: number) => `${Math.round(n / 1000)}k`;
  const priceBuckets = [
    { label: "Hamma narx", short: "Narx" },
    { label: `${km(t1)} gacha`, short: `≤${km(t1)}` },
    { label: `${km(t1)}–${km(t2)}`, short: `${km(t1)}–${km(t2)}` },
    { label: `${km(t2)} dan`, short: `${km(t2)}+` },
  ];
  const passPrice = (mp: number) =>
    priceBucket === 0 ||
    (priceBucket === 1 && mp <= t1) ||
    (priceBucket === 2 && mp > t1 && mp <= t2) ||
    (priceBucket === 3 && mp > t2);

  const q = search.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      allProducts.filter((p) => {
        if (activeCat && p.catId !== activeCat) return false;
        if (onlyDiscount && !((p.discountPercent ?? 0) > 0)) return false;
        if (!passPrice(p.minPrice)) return false;
        if (q && !(p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q))) return false;
        return true;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allProducts, activeCat, onlyDiscount, priceBucket, t1, t2, q],
  );
  const anyFilter = !!activeCat || onlyDiscount || priceBucket > 0 || q !== "";
  const clearFilters = () => { setActiveCat(""); setOnlyDiscount(false); setPriceBucket(0); setSearch(""); setShowPrice(false); };

  // "Mashhur taomlar": chegirmadagilar va rasmli taomlar oldinda
  const popular = useMemo(() => {
    const score = (p: (typeof allProducts)[number]) => ((p.discountPercent ?? 0) > 0 ? 2 : 0) + (p.image ? 1 : 0);
    return [...allProducts].sort((a, b) => score(b) - score(a)).slice(0, 10);
  }, [allProducts]);

  const haptic = useCallback((s: "light" | "medium" = "light") => tg?.HapticFeedback?.impactOccurred(s), [tg]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 1800);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const requestLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) { setGeoStatus("error"); return; }
    setGeoStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo({ lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) });
        setGeoStatus("done");
        haptic("medium");
      },
      () => setGeoStatus("error"),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }, [haptic]);

  const addToCart = (productId: string, sizeIndex: number, qty: number) => {
    setCart((c) => {
      const i = c.findIndex((l) => l.productId === productId && l.sizeIndex === sizeIndex);
      if (i === -1) return [...c, { productId, sizeIndex, qty }];
      const next = [...c];
      next[i] = { ...next[i], qty: next[i].qty + qty };
      return next;
    });
    setBump((b) => b + 1);
    haptic("medium");
    const p = productById.get(productId);
    if (p) showToast(`${p.name} savatga qo'shildi`);
  };
  // AI qoralamasini savatga qo'shadi (bitta yangilanishda — bitta toast).
  const applyAiDraft = (draft: OrderDraft) => {
    if (draft.items.length === 0) return;
    setCart((c) => {
      const next = [...c];
      for (const it of draft.items) {
        const i = next.findIndex((l) => l.productId === it.productId && l.sizeIndex === it.sizeIndex);
        if (i === -1) next.push({ productId: it.productId, sizeIndex: it.sizeIndex, qty: it.qty });
        else next[i] = { ...next[i], qty: next[i].qty + it.qty };
      }
      return next;
    });
    if (draft.type) setType(draft.type);
    if (draft.address) setAddress(draft.address);
    if (draft.comment) setComment(draft.comment);
    setBump((b) => b + 1);
    haptic("medium");
    showToast(`${draft.items.length} ta mahsulot qo'shildi`);
    setView("cart");
  };
  const changeQty = (productId: string, sizeIndex: number, delta: number) => {
    haptic();
    setCart((c) =>
      c
        .map((l) => (l.productId === productId && l.sizeIndex === sizeIndex ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0),
    );
  };
  const qtyInCart = (productId: string) => cart.filter((l) => l.productId === productId).reduce((s, l) => s + l.qty, 0);

  // ---------- Buyurtma yuborish ----------
  const submit = useCallback(async () => {
    setFormError("");
    if (!name.trim()) return setFormError("Ismingizni kiriting");
    if (phone.replace(/\D/g, "").length < 9) return setFormError("Telefon raqamingizni to'liq kiriting");
    if (type === "delivery" && address.trim().length < 3 && !geo) return setFormError("Manzilni kiriting yoki joylashuvni yuboring");
    if (belowMin) return setFormError(`Minimal buyurtma: ${som(shop!.minOrder)}`);

    setSubmitting(true);
    tg?.MainButton.showProgress();
    try {
      const data = await createOrder(
        {
          items: lines.map((l) => ({ productId: l.productId, sizeIndex: l.sizeIndex, qty: l.qty })),
          name, phone, type, payment,
          address: type === "delivery" ? address : undefined,
          location: type === "delivery" && geo ? geo : undefined,
          comment: comment || undefined,
        },
        tg?.initData,
      );
      tg?.HapticFeedback?.notificationOccurred("success");
      setPlaced({ id: data.id, number: data.number, total: data.total, token: data.token });
      if (!tg && data.token) {
        saveWebOrder({ id: data.id, token: data.token });
        saveProfile({ name, phone, address });
        setHasWebOrders(true);
      }
      setCart([]);
      setComment("");
      setGeo(null);
      setGeoStatus("idle");
      setView("done");
      setMyOrders(null);
    } catch (e) {
      tg?.HapticFeedback?.notificationOccurred("error");
      setFormError(e instanceof Error ? e.message : "Xatolik yuz berdi");
    } finally {
      setSubmitting(false);
      tg?.MainButton.hideProgress();
    }
  }, [tg, name, phone, type, address, geo, comment, payment, lines, belowMin, shop]);

  const loadMyOrders = useCallback(async () => {
    try {
      if (tg) {
        setMyOrders((await getMyOrders(tg.initData)).orders);
      } else {
        const refs = loadWebOrders();
        if (refs.length === 0) { setMyOrders([]); return; }
        setMyOrders((await trackOrders({ orders: refs })).orders);
      }
    } catch { /* tarmoq xatosi — ro'yxat o'zgarmaydi */ }
  }, [tg]);

  // ---------- Telegram MainButton / BackButton ----------
  const mainAction = useRef<() => void>(() => {});
  const backAction = useRef<() => void>(() => {});

  const mainButton = (() => {
    if (sheet) return null;
    if (view === "menu" && itemsCount > 0) return { text: `🛒 Savat · ${itemsCount} ta · ${som(itemsTotal)}`, action: () => setView("cart") };
    if (view === "cart" && itemsCount > 0) return { text: `Rasmiylashtirish · ${som(itemsTotal)}`, action: () => setView("checkout") };
    if (view === "checkout" && itemsCount > 0) return { text: `Buyurtma berish · ${som(total)}`, action: submit };
    if (view === "done") return { text: "Menyuga qaytish", action: () => setView("menu") };
    return null;
  })();
  mainAction.current = mainButton?.action ?? (() => {});
  backAction.current = () => {
    if (sheet) setSheet(null);
    else if (view === "checkout") setView("cart");
    else setView("menu");
  };

  useEffect(() => {
    if (!tg) return;
    const onMain = () => mainAction.current();
    const onBack = () => backAction.current();
    tg.MainButton.onClick(onMain);
    tg.BackButton.onClick(onBack);
    return () => { tg.MainButton.offClick(onMain); tg.BackButton.offClick(onBack); };
  }, [tg]);

  useEffect(() => {
    if (!tg) return;
    // Mahsulot oynasi ochiq bo'lsa, MainButton'ni o'sha oyna boshqaradi
    if (sheet) { tg.BackButton.show(); return; }
    if (mainButton) {
      tg.MainButton.setParams({ text: mainButton.text, color: "#ff6b00", text_color: "#ffffff", is_active: !submitting, is_visible: true });
    } else tg.MainButton.hide();
    if (view !== "menu" || sheet) tg.BackButton.show();
    else tg.BackButton.hide();
  }, [tg, mainButton?.text, submitting, view, sheet]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (view === "orders") loadMyOrders();
    window.scrollTo({ top: 0 });
  }, [view, loadMyOrders]);

  // Kategoriya filtri o'zgarganda tepaga qaytamiz (natijalar yangilanadi)
  const chooseCat = (id: string) => { haptic(); setActiveCat((prev) => (prev === id ? "" : id)); window.scrollTo({ top: 0, behavior: "smooth" }); };

  // ---------- Render ----------
  if (loadError) return <Centered emoji="😕" text={loadError} />;
  if (!shop) return <Splash />;

  return (
    <div className={`mx-auto w-full max-w-6xl ${tg ? "pb-6" : "pb-28"}`}>
      {toast && (
        <div className="animate-toast pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4">
          <div className="flex items-center gap-2 rounded-full bg-green-500 px-4 py-2.5 text-sm font-bold text-white shadow-xl shadow-green-500/40">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0" aria-hidden="true">
              <path d="M5 13l4 4L19 7" />
            </svg>
            <span className="line-clamp-1 max-w-[75vw]">{toast}</span>
          </div>
        </div>
      )}
      {view === "menu" && (
        <>
          <Header shop={shop} onOrders={() => setView("orders")} hasOrders={!!myOrders?.length || hasWebOrders} showHome={!tg} />

          {/* Hero banner — ko'zga tashlanadigan, mijozni darhol tortadigan */}
          <section className="px-4 pt-4 md:px-6">
            <div className="relative overflow-hidden rounded-3xl border border-brand/30 bg-gradient-to-br from-brand/25 via-card to-ink p-5 shadow-xl shadow-brand/10 md:p-7">
              <div className="pointer-events-none absolute -right-6 -top-6 text-[8rem] opacity-20 blur-[1px] md:text-[11rem]">🍕</div>
              <div className="pointer-events-none absolute right-10 bottom-2 animate-float text-5xl opacity-30 md:text-6xl">🔥</div>
              <div className="relative max-w-lg">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/20 px-3 py-1 text-xs font-bold text-brand ring-1 ring-brand/40">
                  ⚡ Issiq va tez yetkazib beramiz
                </span>
                <h1 className="mt-3 text-2xl font-black leading-tight text-white md:text-4xl">
                  Mazza qiladigan taomlar<br />bir bosishda.
                </h1>
                <p className="mt-2 text-sm text-white/70 md:text-base">{shop.slogan || "Eng sara masalliqlar, issiqqina yetib keladi."}</p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {discountCount > 0 && (
                    <button
                      onClick={() => { haptic(); setOnlyDiscount(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                      className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-ink shadow-lg shadow-brand/40 transition hover:-translate-y-0.5 hover:bg-brand-dark"
                    >
                      🔥 Chegirmalar · {discountCount} ta
                    </button>
                  )}
                  <div className="flex items-center gap-3 text-xs font-semibold text-white/70">
                    <span className="inline-flex items-center gap-1">🚀 {shop.deliveryFee > 0 ? som(shop.deliveryFee) : "Bepul"} yetkazish</span>
                    <span className="inline-flex items-center gap-1">🕒 {shop.workHours}</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Sticky filtr paneli */}
          <div className="sticky top-0 z-20 mt-4 border-y border-line bg-ink/95 backdrop-blur">
            <div className="px-4 pt-3 md:px-6">
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base text-muted">🔍</span>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Taom qidirish..."
                  className="w-full rounded-2xl border border-line bg-card py-3 pl-11 pr-11 text-sm text-white placeholder:text-muted outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/25"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Qidiruvni tozalash"
                    className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-card-2 text-xs text-muted transition hover:text-white"
                  >
                    ✕
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => { haptic(); setAiOpen(true); }}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-brand/40 bg-brand/10 py-2.5 text-sm font-bold text-brand transition hover:bg-brand/20"
              >
                ✨ AI bilan buyurtma
              </button>
            </div>

            {/* Filtr chiplari: chegirma, narx, kategoriyalar */}
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-4 py-3 md:px-6">
              <FilterChip active={onlyDiscount} onClick={() => { haptic(); setOnlyDiscount((v) => !v); }}>
                🔥 Chegirma{discountCount > 0 ? ` ${discountCount}` : ""}
              </FilterChip>
              {maxP > 0 && (
                <FilterChip active={priceBucket > 0 || showPrice} onClick={() => { haptic(); setShowPrice((v) => !v); }}>
                  💰 {priceBucket > 0 ? priceBuckets[priceBucket].short : "Narx"} <span className="text-[10px] opacity-70">▾</span>
                </FilterChip>
              )}
              <span className="mx-0.5 h-5 w-px shrink-0 bg-line" />
              <FilterChip active={!activeCat} onClick={() => chooseCat("")}>Hammasi</FilterChip>
              {categories.map((c) => (
                <FilterChip key={c.id} active={activeCat === c.id} onClick={() => chooseCat(c.id)}>
                  {c.emoji} {c.name}
                </FilterChip>
              ))}
            </div>

            {/* Narx oralig'i tanlovi (ochilganda) */}
            {showPrice && maxP > 0 && (
              <div className="animate-fade flex flex-wrap gap-2 border-t border-line/60 px-4 pb-3 pt-3 md:px-6">
                {priceBuckets.map((b, i) => (
                  <button
                    key={i}
                    onClick={() => { haptic(); setPriceBucket(i); }}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      priceBucket === i ? "border-gold bg-gold/15 text-gold" : "border-line bg-card text-white/70 hover:border-gold/40"
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            )}

            {/* Faol filtrlar soni + tozalash */}
            {anyFilter && (
              <div className="flex items-center justify-between border-t border-line/60 px-4 py-2 text-xs md:px-6">
                <span className="font-semibold text-muted">{filtered.length} ta taom topildi</span>
                <button onClick={() => { haptic(); clearFilters(); }} className="inline-flex items-center gap-1 font-bold text-brand transition hover:text-brand-dark">
                  ✕ Tozalash
                </button>
              </div>
            )}
          </div>

          {!shop.isOpen && (
            <div className="mx-4 mt-4 rounded-2xl border border-gold/30 bg-gold/10 p-4 text-sm text-gold">
              ⏰ Hozir yopiqmiz. Ish vaqti: {shop.workHours}. Menyuni ko&apos;rishingiz mumkin.
            </div>
          )}

          {categories.length === 0 && <Centered emoji="🍕" text="Menyu tez orada qo'shiladi" />}

          {anyFilter ? (
            /* Filtrlangan natijalar — tekis grid */
            filtered.length === 0 ? (
              <Centered emoji="🔍" text="Bu filtrlar bo'yicha taom topilmadi" action={{ label: "Filtrlarni tozalash", onClick: clearFilters }} />
            ) : (
              <section className="animate-fade px-4 pt-5 md:px-6">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                  {filtered.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      emoji={p.emoji}
                      inCart={qtyInCart(p.id)}
                      onOpen={() => { haptic(); setSheet({ product: p, emoji: p.emoji }); }}
                      onQuickAdd={() => (p.sizes.length === 1 ? addToCart(p.id, 0, 1) : setSheet({ product: p, emoji: p.emoji }))}
                    />
                  ))}
                </div>
              </section>
            )
          ) : (
            <>
              {/* Mashhur taomlar — gorizontal karusel */}
              {popular.length > 0 && (
                <section className="pt-5">
                  <h2 className="mb-3 px-4 text-xl font-extrabold md:px-6 md:text-2xl">🔥 Mashhur taomlar</h2>
                  <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 md:px-6 md:gap-4">
                    {popular.map((p) => (
                      <div key={p.id} className="w-40 shrink-0 snap-start sm:w-44 md:w-48">
                        <ProductCard
                          product={p}
                          emoji={p.emoji}
                          inCart={qtyInCart(p.id)}
                          onOpen={() => { haptic(); setSheet({ product: p, emoji: p.emoji }); }}
                          onQuickAdd={() => (p.sizes.length === 1 ? addToCart(p.id, 0, 1) : setSheet({ product: p, emoji: p.emoji }))}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Kategoriya bo'limlari */}
              {categories.map((c) => (
                <section key={c.id} className="px-4 pt-6 md:px-6">
                  <h2 className="mb-3 text-xl font-extrabold md:text-2xl">{c.emoji} {c.name}</h2>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                    {c.products.map((p) => (
                      <ProductCard
                        key={p.id}
                        product={p}
                        emoji={c.emoji}
                        inCart={qtyInCart(p.id)}
                        onOpen={() => { haptic(); setSheet({ product: p, emoji: c.emoji }); }}
                        onQuickAdd={() => (p.sizes.length === 1 ? addToCart(p.id, 0, 1) : setSheet({ product: p, emoji: c.emoji }))}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </>
          )}

          <SiteFooter shopName={shop.name} phone={shop.phone} botUsername={shop.botUsername} instagram={shop.instagram} className="mt-12" />
        </>
      )}

      {view === "cart" && (
        <Page title="🛒 Savat" onBack={tg ? undefined : () => setView("menu")}>
          {lines.length === 0 ? (
            <Centered emoji="🛒" text="Savatingiz bo'sh" action={{ label: "Menyuga o'tish", onClick: () => setView("menu") }} />
          ) : (
            <>
              <div className="space-y-3">
                {lines.map((l) => (
                  <div key={`${l.productId}-${l.sizeIndex}`} className="flex items-center gap-3 rounded-2xl bg-card p-3">
                    <Thumb src={l.product.image} emoji="🍕" emojiSize="text-3xl" className="h-16 w-16 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold">{l.product.name}</div>
                      {l.size.label && <div className="text-xs text-muted">{l.size.label}</div>}
                      <div className="mt-1 flex items-center gap-2 text-sm">
                        {l.product.discountPercent > 0 && <span className="text-xs text-muted line-through">{som(l.size.price * l.qty)}</span>}
                        <span className="font-bold text-gold">{som(l.price * l.qty)}</span>
                      </div>
                    </div>
                    <Stepper qty={l.qty} onMinus={() => changeQty(l.productId, l.sizeIndex, -1)} onPlus={() => changeQty(l.productId, l.sizeIndex, 1)} />
                  </div>
                ))}
              </div>
              <button onClick={() => setView("menu")} className="mt-4 w-full rounded-2xl border border-dashed border-line py-3 text-sm text-muted">
                + Yana qo&apos;shish
              </button>
              <Totals itemsTotal={itemsTotal} />
              {belowMin && <p className="mt-3 text-sm text-gold">Minimal buyurtma: {som(shop.minOrder)}</p>}
              {!tg && <FallbackButton label={`Rasmiylashtirish · ${som(itemsTotal)}`} onClick={() => setView("checkout")} />}
            </>
          )}
        </Page>
      )}

      {view === "checkout" && (
        <Page title="📝 Buyurtmani rasmiylashtirish" onBack={tg ? undefined : () => setView("cart")}>
          <Field label="Ismingiz">
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Ism" />
          </Field>
          <Field label="Telefon raqam">
            <div className="flex gap-2">
              <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className={inputCls} placeholder="+998 90 123 45 67" />
              {tg?.requestContact && tg.isVersionAtLeast("6.9") && (
                <button
                  type="button"
                  onClick={() =>
                    tg.requestContact!((ok, res) => {
                      const p = res?.responseUnsafe?.contact?.phone_number;
                      if (ok && p) setPhone(p.startsWith("+") ? p : `+${p}`);
                    })
                  }
                  className="shrink-0 rounded-xl bg-card-2 px-3 text-sm"
                  title="Telegram raqamini ulashish"
                >
                  📱
                </button>
              )}
            </div>
          </Field>

          <Field label="Qanday olasiz?">
            <Segmented
              value={type}
              onChange={(v) => setType(v as "delivery" | "pickup")}
              options={[
                { value: "delivery", label: `🚗 Yetkazib berish`, hint: shop.deliveryFee ? `+${som(shop.deliveryFee)}` : "bepul" },
                { value: "pickup", label: "🏃 Olib ketaman", hint: "bepul" },
              ]}
            />
          </Field>

          {type === "delivery" ? (
            <>
              <Field label="Manzil">
                <textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={2} className={inputCls}
                  placeholder="Mahalla, ko'cha, uy raqami, mo'ljal" />
              </Field>
              <div className="-mt-2 mb-4">
                <button
                  type="button"
                  onClick={requestLocation}
                  disabled={geoStatus === "loading"}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border py-3 text-sm font-semibold transition disabled:opacity-60 ${
                    geo ? "border-green-500/50 bg-green-500/10 text-green-300" : "border-line bg-card-2 text-muted"
                  }`}
                >
                  {geoStatus === "loading" ? "📍 Aniqlanmoqda..." : geo ? "✅ Joylashuv biriktirildi" : "📍 Joriy joylashuvni yuborish"}
                </button>
                {geo && (
                  <div className="mt-1.5 flex items-center justify-between text-xs">
                    <a href={`https://maps.google.com/?q=${geo.lat},${geo.lng}`} target="_blank" rel="noopener noreferrer" className="text-brand">
                      Xaritada tekshirish →
                    </a>
                    <button type="button" onClick={() => { setGeo(null); setGeoStatus("idle"); }} className="text-muted">
                      Bekor qilish
                    </button>
                  </div>
                )}
                {geoStatus === "error" && (
                  <p className="mt-1.5 text-xs text-gold">Joylashuvni olib bo&apos;lmadi. Brauzerda ruxsat bering yoki manzilni qo&apos;lda yozing.</p>
                )}
              </div>
            </>
          ) : (
            <p className="mb-4 rounded-xl bg-card p-3 text-sm text-muted">📍 Olib ketish manzili: {shop.address}</p>
          )}

          <Field label="To'lov (buyurtma olganda)">
            <div className="grid grid-cols-3 gap-2">
              {([
                ["cash", "💵", "Naqd"],
                ["click", "📲", "Click"],
                ["card", "💳", "Karta"],
              ] as const).map(([v, icon, label]) => (
                <button key={v} type="button" onClick={() => { haptic(); setPayment(v); }}
                  className={`rounded-xl border py-3 text-sm font-semibold transition ${
                    payment === v ? "border-brand bg-brand/15 text-white" : "border-line bg-card text-muted"
                  }`}>
                  <div className="text-xl">{icon}</div>{label}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Izoh (ixtiyoriy)">
            <input value={comment} onChange={(e) => setComment(e.target.value)} className={inputCls} placeholder="Masalan: piyozsiz, achchiqroq" />
          </Field>

          <Totals itemsTotal={itemsTotal} deliveryFee={deliveryFee} total={total} />
          {formError && <p className="mt-3 rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{formError}</p>}
          {!tg && (
            <FallbackButton
              label={submitting ? "Yuborilmoqda..." : `Buyurtma berish · ${som(total)}`}
              onClick={submit}
              disabled={submitting}
            />
          )}
        </Page>
      )}

      {view === "done" && placed && (
        <div className="animate-fade flex min-h-dvh flex-col items-center justify-center px-6 text-center">
          <div className="animate-pop mb-4 text-7xl">🎉</div>
          <h1 className="text-2xl font-extrabold">Buyurtma #{placed.number} qabul qilindi!</h1>
          <p className="mt-2 text-muted">Jami: <span className="font-bold text-gold">{som(placed.total)}</span></p>
          <p className="mt-4 max-w-xs text-sm text-muted">
            {tg
              ? "Operator tez orada tasdiqlaydi. Holat o'zgarganda Telegram orqali xabar beramiz."
              : "Operator tez orada siz bilan bog'lanadi. Holatni shu sahifadagi \"Buyurtmalarim\" bo'limida kuzatishingiz mumkin."}
          </p>
          {!tg && placed.token && shop.botUsername && (
            <a
              href={`https://t.me/${shop.botUsername}?start=o_${placed.id}_${placed.token}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-block rounded-2xl px-6 py-3 font-semibold text-white"
              style={{ backgroundColor: "#2AABEE" }}
            >
              📲 Holatni Telegram&apos;da kuzatish
            </a>
          )}
          <button onClick={() => setView("orders")} className="mt-6 text-sm font-semibold text-brand">Buyurtmalarim →</button>
          {!tg && (
            <button onClick={() => setView("menu")} className="mt-3 text-sm font-semibold text-muted">Menyuga qaytish</button>
          )}
        </div>
      )}

      {view === "orders" && (
        <Page title="📦 Buyurtmalarim" onBack={tg ? undefined : () => setView("menu")}>
          {myOrders === null ? (
            <Centered emoji="⏳" text="Yuklanmoqda..." />
          ) : myOrders.length === 0 ? (
            <Centered emoji="📭" text="Hali buyurtma bermagansiz" />
          ) : (
            <div className="space-y-3">
              {myOrders.map((o) => (
                <div key={o.id} className="rounded-2xl bg-card p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">#{o.number}</span>
                    <StatusChip status={o.status} />
                  </div>
                  <div className="mt-2 text-sm text-muted">
                    {o.items.map((i) => `${i.name}${i.size ? ` (${i.size})` : ""} × ${i.qty}`).join(", ")}
                  </div>
                  <div className="mt-2 flex justify-between text-sm">
                    <span className="text-muted">{new Date(o.createdAt).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
                    <span className="font-bold text-gold">{som(o.total)}</span>
                  </div>
                </div>
              ))}
              <button onClick={loadMyOrders} className="w-full py-3 text-sm text-muted">↻ Yangilash</button>
            </div>
          )}
        </Page>
      )}

      {/* Telegram tashqarisida (brauzerda sinash uchun) pastki tugma */}
      {!tg && view === "menu" && itemsCount > 0 && (
        <FallbackButton key={bump} label={`🛒 Savat · ${itemsCount} ta · ${som(itemsTotal)}`} onClick={() => setView("cart")} />
      )}

      {sheet && (
        <ProductSheet
          product={sheet.product}
          emoji={sheet.emoji}
          onClose={() => setSheet(null)}
          onAdd={(sizeIndex, qty) => { addToCart(sheet.product.id, sizeIndex, qty); setSheet(null); }}
          haptic={haptic}
          tg={tg}
        />
      )}

      <AiOrderModal open={aiOpen} onClose={() => setAiOpen(false)} onApply={applyAiDraft} />
    </div>
  );
}

// ================= Komponentlar =================
const inputCls =
  "w-full rounded-xl border border-line bg-card px-4 py-3 text-[15px] text-white placeholder:text-muted outline-none focus:border-brand";

function Splash() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-sm.png" width="256" height="256" alt="" className="h-28 w-28 animate-pulse rounded-full" />
      <p className="text-sm text-muted">Menyu yuklanmoqda...</p>
    </div>
  );
}

function Header({ shop, onOrders, hasOrders, showHome }: { shop: Shop; onOrders?: () => void; hasOrders: boolean; showHome?: boolean }) {
  return (
    <header className="relative px-4 pb-4 pt-5 md:px-6 md:pt-8 bg-[radial-gradient(ellipse_30%_140%_at_70%_0%,rgba(255,107,0,0.2),transparent_100%)]">
      <div className="relative flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-sm.png" width="256" height="256" alt={shop.name} className="h-14 w-14 rounded-full ring-2 ring-brand/60 md:h-20 md:w-20" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-extrabold leading-tight md:text-2xl">{shop.name}</h1>
          <p className="text-xs font-semibold tracking-wide text-gold">{shop.slogan}</p>
          <p className="mt-0.5 text-xs text-muted">
            <span className={shop.isOpen ? "text-green-400" : "text-red-400"}>●</span>{" "}
            {shop.isOpen ? "Ochiq" : "Yopiq"} · {shop.workHours}
          </p>
        </div>
        {showHome && (
          <Link href="/" className="rounded-full border border-line bg-card/70 p-3 text-lg backdrop-blur transition hover:border-brand/40" aria-label="Bosh sahifa" title="Bosh sahifa">🏠</Link>
        )}
        {onOrders && (
          <button onClick={onOrders} className="relative rounded-full border border-line bg-card/70 p-3 text-lg backdrop-blur transition hover:border-brand/40" aria-label="Buyurtmalarim">
            📦
            {hasOrders && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-brand ring-2 ring-ink" />}
          </button>
        )}
      </div>
    </header>
  );
}

function Thumb({ src, emoji, className, emojiSize = "text-5xl sm:text-6xl" }: {
  src: string | null; emoji: string; className: string; emojiSize?: string;
}) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={600} height={600} loading="lazy" decoding="async" className={`${className} object-cover`} />
  ) : (
    <div className={`${className} placeholder-food relative flex items-center justify-center overflow-hidden`}>
      <span className={`select-none ${emojiSize} drop-shadow-[0_8px_16px_rgba(0,0,0,0.55)]`}>{emoji}</span>
      <span className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/5" />
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold transition ${
        active
          ? "border-brand bg-brand text-ink shadow-md shadow-brand/30"
          : "border-line bg-card text-white/70 hover:border-brand/40 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

function ProductCard({ product, emoji, inCart, onOpen, onQuickAdd }: {
  product: Product; emoji: string; inCart: number; onOpen: () => void; onQuickAdd: () => void;
}) {
  const minPrice = Math.min(...product.sizes.map((s) => s.price));
  const discount = product.discountPercent ?? 0;
  const discMin = discountedPrice(minPrice, discount);
  const [added, setAdded] = useState(false);
  const addedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (addedTimer.current) clearTimeout(addedTimer.current); }, []);
  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    onQuickAdd();
    // Faqat bitta o'lchamli mahsulot to'g'ridan qo'shiladi — shunda ✓ ko'rsatamiz
    if (product.sizes.length === 1) {
      setAdded(true);
      if (addedTimer.current) clearTimeout(addedTimer.current);
      addedTimer.current = setTimeout(() => setAdded(false), 1100);
    }
  };
  return (
    <div
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-sm transition duration-200 hover:-translate-y-1 hover:border-brand/40 hover:shadow-xl hover:shadow-black/40"
      onClick={onOpen}
    >
      <div className="relative overflow-hidden">
        <Thumb src={product.image} emoji={emoji} className="aspect-square w-full transition-transform duration-300 group-hover:scale-[1.06]" />
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-80" />
        {inCart > 0 && (
          <span className="absolute left-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-2 text-xs font-bold text-ink shadow-md shadow-brand/40">{inCart}</span>
        )}
        {discount > 0 && (
          <span className="absolute right-2 top-2 rounded-full bg-red-700 px-2 py-0.5 text-[11px] font-extrabold shadow-md shadow-red-500/40">🔥 −{discount}%</span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-2.5 sm:p-3">
        <h3 className="line-clamp-2 text-sm font-bold leading-tight">{product.name}</h3>
        {product.description && <p className="mt-1 line-clamp-2 text-xs text-muted">{product.description}</p>}
        <div className="mt-auto flex items-center justify-between gap-1 pt-3">
          {discount > 0 ? (
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="text-[11px] text-muted line-through">{som(minPrice)}</span>
              <span className="text-[15px] font-extrabold text-gold">{som(discMin)}</span>
            </span>
          ) : (
            <span className="min-w-0 whitespace-nowrap text-[15px] font-extrabold text-gold">{som(minPrice)}</span>
          )}
          <button
            onClick={handleAdd}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full shadow-md transition active:scale-90 ${added ? "bg-green-500 shadow-green-500/40" : "bg-brand shadow-brand/30 hover:bg-brand-dark"}`}
            aria-label="Savatga qo'shish"
          >
            {added ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="animate-pop h-[18px] w-[18px]" aria-hidden="true">
                <path d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
                <circle cx="9" cy="20" r="1.4" />
                <circle cx="18" cy="20" r="1.4" />
                <path d="M2.5 3h2l2.3 11.4a1.6 1.6 0 0 0 1.6 1.3h8.1a1.6 1.6 0 0 0 1.6-1.3L21 7H6" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function ProductSheet({ product, emoji, onClose, onAdd, haptic, tg }: {
  product: Product; emoji: string; onClose: () => void; onAdd: (sizeIndex: number, qty: number) => void;
  haptic: () => void; tg: TgWebApp | null;
}) {
  const [sizeIndex, setSizeIndex] = useState(0);
  const [qty, setQty] = useState(1);
  const discount = product.discountPercent ?? 0;
  const origPrice = product.sizes[sizeIndex].price * qty;
  const price = discountedPrice(product.sizes[sizeIndex].price, discount) * qty;

  const addRef = useRef(() => onAdd(sizeIndex, qty));
  addRef.current = () => onAdd(sizeIndex, qty);
  useEffect(() => {
    if (!tg) return;
    const cb = () => addRef.current();
    tg.MainButton.onClick(cb);
    return () => tg.MainButton.offClick(cb);
  }, [tg]);
  useEffect(() => {
    tg?.MainButton.setParams({ text: `Savatga qo'shish · ${som(price)}`, color: "#ff6b00", text_color: "#ffffff", is_visible: true, is_active: true });
  }, [tg, price]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" onClick={onClose}>
      <div className="animate-fade absolute inset-0 bg-black/70" />
      <div className="animate-sheet relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-card pb-6 sm:max-w-lg sm:rounded-3xl md:max-w-3xl md:pb-0" onClick={(e) => e.stopPropagation()}>
        <div className="md:grid md:grid-cols-2">
        <div className="relative">
          <Thumb src={product.image} emoji={emoji} emojiSize="text-7xl sm:text-8xl" className="aspect-[4/3] w-full md:aspect-auto md:h-full md:min-h-[420px]" />
          {discount > 0 && (
            <span className="absolute left-3 top-3 rounded-full bg-red-700 px-2.5 py-1 text-xs font-extrabold shadow-md shadow-red-500/40">−{discount}%</span>
          )}
          <button onClick={onClose} className="absolute right-3 top-3 h-9 w-9 rounded-full bg-black/60 text-lg" aria-label="Yopish">✕</button>
        </div>
        <div className="p-5 md:flex md:flex-col md:justify-center md:p-8">
          <h2 className="text-2xl font-extrabold md:text-3xl">{product.name}</h2>
          {product.description && <p className="mt-2 text-sm text-muted">{product.description}</p>}

          {product.sizes.length > 1 && (
            <div className="mt-5">
              <Segmented
                value={String(sizeIndex)}
                onChange={(v) => { haptic(); setSizeIndex(Number(v)); }}
                options={product.sizes.map((s, i) => ({ value: String(i), label: s.label || `${i + 1}`, hint: som(discountedPrice(s.price, discount)) }))}
              />
            </div>
          )}

          <div className="mt-6 flex items-center justify-between">
            <Stepper qty={qty} onMinus={() => { haptic(); setQty((q) => Math.max(1, q - 1)); }} onPlus={() => { haptic(); setQty((q) => Math.min(50, q + 1)); }} big />
            <span className="flex flex-col items-end leading-tight">
              {discount > 0 && <span className="text-sm text-muted line-through">{som(origPrice)}</span>}
              <span className="text-2xl font-extrabold text-gold">{som(price)}</span>
            </span>
          </div>

          {!tg && (
            <button onClick={() => onAdd(sizeIndex, qty)} className="mt-6 w-full rounded-2xl bg-brand py-4 font-bold active:bg-brand-dark">
              Savatga qo&apos;shish · {som(price)}
            </button>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}

function Stepper({ qty, onMinus, onPlus, big }: { qty: number; onMinus: () => void; onPlus: () => void; big?: boolean }) {
  const btn = `${big ? "h-11 w-11 text-2xl" : "h-8 w-8 text-lg"} flex items-center justify-center rounded-full bg-card-2 font-bold active:scale-90`;
  return (
    <div className="flex items-center gap-3">
      <button onClick={onMinus} className={btn} aria-label="Kamaytirish">−</button>
      <span className={`${big ? "text-xl" : ""} min-w-6 text-center font-bold`}>{qty}</span>
      <button onClick={onPlus} className={btn} aria-label="Ko'paytirish">+</button>
    </div>
  );
}

function Segmented({ value, onChange, options }: {
  value: string; onChange: (v: string) => void; options: { value: string; label: string; hint?: string }[];
}) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)}
          className={`rounded-xl border px-2 py-3 text-sm font-semibold transition ${
            value === o.value ? "border-brand bg-brand/15 text-white" : "border-line bg-card-2 text-muted"
          }`}>
          {o.label}
          {o.hint && <div className="mt-0.5 text-xs font-normal opacity-80">{o.hint}</div>}
        </button>
      ))}
    </div>
  );
}

function Totals({ itemsTotal, deliveryFee, total }: { itemsTotal: number; deliveryFee?: number; total?: number }) {
  return (
    <div className="mt-6 space-y-2 rounded-2xl bg-card p-4 text-sm">
      <Row label="Mahsulotlar" value={som(itemsTotal)} />
      {deliveryFee !== undefined && <Row label="Yetkazib berish" value={deliveryFee ? som(deliveryFee) : "bepul"} />}
      <div className="border-t border-line pt-2">
        <Row label={<b className="text-base">Jami</b>} value={<b className="text-base text-gold">{som(total ?? itemsTotal)}</b>} />
      </div>
    </div>
  );
}
const Row = ({ label, value }: { label: React.ReactNode; value: React.ReactNode }) => (
  <div className="flex items-center justify-between"><span className="text-muted">{label}</span><span>{value}</span></div>
);

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="mb-4 block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
      {children}
    </label>
  );
}

function Page({ title, onBack, children }: { title: string; onBack?: () => void; children: React.ReactNode }) {
  return (
    <div className="animate-fade mx-auto w-full max-w-xl px-4 pt-5 md:pt-8">
      <div className="mb-5 flex items-center gap-3">
        {onBack && <button onClick={onBack} className="rounded-full bg-card-2 px-3 py-1.5 text-sm">←</button>}
        <h1 className="text-xl font-extrabold">{title}</h1>
      </div>
      {children}
    </div>
  );
}

function StatusChip({ status }: { status: string }) {
  const color =
    status === "done" ? "bg-green-500/15 text-green-300"
    : status === "cancelled" ? "bg-red-500/15 text-red-300"
    : "bg-brand/15 text-brand";
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold ${color}`}>{STATUS_LABEL[status] ?? status}</span>;
}

function Centered({ emoji, text, action }: { emoji: string; text: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
      <div className="mb-3 text-5xl">{emoji}</div>
      <p className="text-muted">{text}</p>
      {action && <button onClick={action.onClick} className="mt-5 rounded-full bg-brand px-6 py-3 font-semibold">{action.label}</button>}
    </div>
  );
}

function FallbackButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-ink via-ink to-transparent p-4 pt-8">
      <button onClick={onClick} disabled={disabled} className="animate-pop mx-auto block w-full max-w-md rounded-2xl bg-brand py-4 font-bold shadow-lg shadow-brand/30 active:bg-brand-dark disabled:opacity-60">
        {label}
      </button>
    </div>
  );
}
