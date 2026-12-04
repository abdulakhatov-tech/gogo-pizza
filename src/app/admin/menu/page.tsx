"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/components/admin/api";
import { useRole } from "@/components/admin/AdminShell";
import { Button, Card, ErrorText, inputCls, Label, Modal, Select, Toggle, useConfirm } from "@/components/admin/ui";
import { som } from "@/lib/format";
import { productImage } from "@/lib/img";
import { roleAtLeast } from "@/lib/roles";

interface Category { _id: string; name: string; emoji: string; active: boolean; sort: number }
interface Product {
  _id: string; categoryId: string; name: string; description: string;
  imageUrl: string | null; imagePublicId: string | null; imageId: string | null;
  sizes: { label: string; price: number }[]; available: boolean; discountPercent?: number; sort: number;
}

export default function MenuPage() {
  const role = useRole();
  const canEdit = roleAtLeast(role, "superadmin");
  const { confirm, confirmUI } = useConfirm();
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [editProduct, setEditProduct] = useState<Partial<Product> | null>(null);
  const [editCategory, setEditCategory] = useState<Partial<Category> | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const d = await api<{ categories: Category[]; products: Product[] }>("/api/admin/categories");
    setCategories(d.categories);
    setProducts(d.products);
  }, []);
  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  const seed = async () => {
    try { await api("/api/admin/seed", { method: "POST" }); await load(); } catch (e) { setError((e as Error).message); }
  };
  const toggleAvailable = async (p: Product) => {
    setProducts((ps) => ps.map((x) => (x._id === p._id ? { ...x, available: !x.available } : x)));
    await api(`/api/admin/products/${p._id}`, { method: "PATCH", json: { available: !p.available } }).catch((e) => { alert(e.message); load(); });
  };
  const deleteCategory = async (c: Category) => {
    if (!(await confirm({ title: `"${c.name}" bo'limini o'chirasizmi?`, body: "Bo'lim o'chiriladi. Buni ortga qaytarib bo'lmaydi.", confirmLabel: "O'chirish", danger: true }))) return;
    try { await api(`/api/admin/categories/${c._id}`, { method: "DELETE" }); await load(); } catch (e) { alert((e as Error).message); }
  };

  if (!categories) return <p className="text-muted">{error || "Yuklanmoqda..."}</p>;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Menyu</h1>
        {canEdit && (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setEditCategory({ emoji: "🍕", active: true })}>+ Bo&apos;lim</Button>
            {categories.length > 0 && (
              <Button onClick={() => setEditProduct({ categoryId: categories[0]._id, sizes: [{ label: "", price: 0 }], available: true, description: "" })}>
                + Mahsulot
              </Button>
            )}
          </div>
        )}
      </div>
      <ErrorText text={error} />

      {!canEdit && (
        <p className="mb-5 rounded-xl bg-card-2 p-3 text-sm text-muted">
          ℹ️ Siz mahsulotning <b>sotuvda bor/yo&apos;qligini</b> boshqara olasiz. Mahsulot qo&apos;shish, tahrirlash yoki o&apos;chirishni super admin yoki egasi bajaradi.
        </p>
      )}

      {categories.length === 0 && (
        <Card className="py-10 text-center">
          {canEdit ? (
            <>
              <p className="mb-4 text-muted">Menyu bo&apos;sh. Namuna GoGo Pizza menyusini yuklab, keyin narxlarni o&apos;zgartirishingiz mumkin.</p>
              <Button onClick={seed}>Namuna menyuni yuklash</Button>
            </>
          ) : (
            <p className="text-muted">Menyu hali to&apos;ldirilmagan.</p>
          )}
        </Card>
      )}

      <div className="space-y-8">
        {categories.map((c) => {
          const items = products.filter((p) => p.categoryId === c._id);
          return (
            <section key={c._id}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className={`text-lg font-bold ${c.active ? "" : "text-muted line-through"}`}>{c.emoji} {c.name} <span className="text-sm font-normal text-muted">({items.length})</span></h2>
                {canEdit && (
                  <div className="flex gap-1">
                    <button onClick={() => setEditCategory(c)} className="rounded-lg px-2 py-1 text-sm text-muted hover:bg-card-2">✏️</button>
                    <button onClick={() => deleteCategory(c)} className="rounded-lg px-2 py-1 text-sm text-muted hover:bg-card-2">🗑</button>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                {items.map((p) => {
                  const img = productImage(p, 200);
                  const info = (
                    <>
                      <div className="flex items-center gap-2">
                        <span className="truncate font-semibold">{p.name}</span>
                        {!!p.discountPercent && p.discountPercent > 0 && (
                          <span className="shrink-0 rounded-full bg-red-500/15 px-1.5 py-0.5 text-[11px] font-bold text-red-300">−{p.discountPercent}%</span>
                        )}
                      </div>
                      <div className="truncate text-xs text-muted">
                        {p.sizes.map((s) => `${s.label ? s.label + " — " : ""}${som(s.price)}`).join(" · ")}
                      </div>
                    </>
                  );
                  return (
                    <Card key={p._id} className={`flex items-center gap-3 p-3 ${p.available ? "" : "opacity-60"}`}>
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt="" className="h-14 w-14 rounded-xl object-cover" />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-card-2 text-2xl">{c.emoji}</div>
                      )}
                      {canEdit ? (
                        <button className="min-w-0 flex-1 text-left" onClick={() => setEditProduct(p)}>{info}</button>
                      ) : (
                        <div className="min-w-0 flex-1">{info}</div>
                      )}
                      <Toggle checked={p.available} onChange={() => toggleAvailable(p)} />
                    </Card>
                  );
                })}
                {items.length === 0 && <p className="text-sm text-muted">Bu bo&apos;limda mahsulot yo&apos;q</p>}
              </div>
            </section>
          );
        })}
      </div>
      <p className="mt-8 text-xs text-muted">💡 Mahsulot tugab qolsa, o&apos;ng tomondagi tugmani o&apos;chiring — mijozlar menyusidan darhol yo&apos;qoladi.</p>

      {editProduct && (
        <ProductModal product={editProduct} categories={categories} onClose={() => setEditProduct(null)} onSaved={() => { setEditProduct(null); load(); }} />
      )}
      {editCategory && (
        <CategoryModal category={editCategory} onClose={() => setEditCategory(null)} onSaved={() => { setEditCategory(null); load(); }} />
      )}
      {confirmUI}
    </div>
  );
}

function CategoryModal({ category, onClose, onSaved }: { category: Partial<Category>; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(category.name ?? "");
  const [emoji, setEmoji] = useState(category.emoji ?? "🍕");
  const [active, setActive] = useState(category.active ?? true);
  const [error, setError] = useState("");
  const save = async () => {
    try {
      const json = { name, emoji, active };
      if (category._id) await api(`/api/admin/categories/${category._id}`, { method: "PATCH", json });
      else await api("/api/admin/categories", { method: "POST", json });
      onSaved();
    } catch (e) { setError((e as Error).message); }
  };
  return (
    <Modal title={category._id ? "Bo'limni tahrirlash" : "Yangi bo'lim"} onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-[80px_1fr] gap-3">
          <Label text="Emoji"><input value={emoji} onChange={(e) => setEmoji(e.target.value)} className={`${inputCls} text-center text-xl`} /></Label>
          <Label text="Nomi"><input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Masalan: Pitsalar" /></Label>
        </div>
        <Toggle checked={active} onChange={setActive} label="Menyuda ko'rinadi" />
        <ErrorText text={error} />
        <Button onClick={save} className="w-full">Saqlash</Button>
      </div>
    </Modal>
  );
}

type SignResponse =
  | { mode: "cloudinary"; cloudName: string; apiKey: string; timestamp: number; signature: string; folder: string }
  | { mode: "mongodb" };

/** Rasmni dekodlash — avval createImageBitmap, bo'lmasa <img> orqali (ko'proq format) */
async function decodeImage(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }
  }
}

/** Zaxira (Cloudinary sozlanmaganda): rasmni ~1200px gacha kichraytirib JPEG qiladi */
async function compressImage(file: File): Promise<File> {
  const src = await decodeImage(file);
  const w = "naturalWidth" in src ? src.naturalWidth : src.width;
  const h = "naturalHeight" in src ? src.naturalHeight : src.height;
  if (!w || !h) throw new Error("Rasmni o'qib bo'lmadi. Boshqa rasm (JPG yoki PNG) tanlang.");

  const scale = Math.min(1, 1200 / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Rasmni qayta ishlab bo'lmadi. Boshqa brauzerda urinib ko'ring.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);

  const toBlob = (q: number) => new Promise<Blob | null>((res) => canvas.toBlob((b) => res(b), "image/jpeg", q));
  let q = 0.85;
  let blob = await toBlob(q);
  const LIMIT = 2 * 1024 * 1024;
  while (blob && blob.size > LIMIT && q > 0.4) {
    q -= 0.15;
    const smaller = await toBlob(q);
    if (!smaller) break;
    blob = smaller;
  }
  if (!blob) throw new Error("Rasmni qayta ishlab bo'lmadi. Boshqa rasm (JPG yoki PNG) tanlang.");
  return new File([blob], "image.jpg", { type: "image/jpeg" });
}

function ProductModal({ product, categories, onClose, onSaved }: {
  product: Partial<Product>; categories: Category[]; onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState({
    name: product.name ?? "",
    description: product.description ?? "",
    categoryId: product.categoryId ?? categories[0]?._id,
    imageUrl: product.imageUrl ?? null as string | null,
    imagePublicId: product.imagePublicId ?? null as string | null,
    imageId: product.imageId ?? null as string | null,
    available: product.available ?? true,
    discountPercent: product.discountPercent ? String(product.discountPercent) : "",
    sizes: product.sizes?.length ? product.sizes.map((s) => ({ label: s.label, price: String(s.price) })) : [{ label: "", price: "" }],
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { confirm, confirmUI } = useConfirm();
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const preview = productImage({ imageUrl: form.imageUrl, imageId: form.imageId }, 300);
  const hasImage = !!preview;

  const upload = async (file: File) => {
    setUploading(true);
    setError("");
    try {
      const sig = await api<SignResponse>("/api/admin/images");
      if (sig.mode === "cloudinary") {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("api_key", sig.apiKey);
        fd.append("timestamp", String(sig.timestamp));
        fd.append("signature", sig.signature);
        fd.append("folder", sig.folder);
        const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, { method: "POST", body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error?.message || "Rasmni yuklab bo'lmadi");
        setForm((f) => ({ ...f, imageUrl: data.secure_url as string, imagePublicId: (data.public_id as string) ?? null, imageId: null }));
      } else {
        // Zaxira: bazaga saqlash (legacy)
        const compressed = await compressImage(file);
        const fd = new FormData();
        fd.append("file", compressed);
        const { id } = await api<{ id: string }>("/api/admin/images", { method: "POST", body: fd });
        setForm((f) => ({ ...f, imageId: id, imageUrl: null, imagePublicId: null }));
      }
    } catch (e) { setError((e as Error).message); }
    finally { setUploading(false); }
  };

  const clearImage = () => setForm((f) => ({ ...f, imageUrl: null, imagePublicId: null, imageId: null }));

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const json = {
        name: form.name,
        description: form.description,
        categoryId: form.categoryId,
        available: form.available,
        imageUrl: form.imageUrl,
        imagePublicId: form.imagePublicId,
        imageId: form.imageId,
        discountPercent: Number(form.discountPercent) || 0,
        sizes: form.sizes.filter((s) => s.price !== "").map((s) => ({ label: s.label.trim(), price: Number(s.price) })),
      };
      if (product._id) await api(`/api/admin/products/${product._id}`, { method: "PATCH", json });
      else await api("/api/admin/products", { method: "POST", json });
      onSaved();
    } catch (e) { setError((e as Error).message); }
    finally { setSaving(false); }
  };

  const remove = async () => {
    if (!product._id) return;
    if (!(await confirm({ title: `"${product.name}" ni o'chirasizmi?`, body: "Mahsulot menyudan butunlay o'chiriladi.", confirmLabel: "O'chirish", danger: true }))) return;
    try { await api(`/api/admin/products/${product._id}`, { method: "DELETE" }); onSaved(); } catch (e) { setError((e as Error).message); }
  };

  return (
    <>
    <Modal title={product._id ? "Mahsulotni tahrirlash" : "Yangi mahsulot"} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="h-24 w-24 rounded-2xl object-cover" />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-card-2 text-3xl">📷</div>
          )}
          <div className="space-y-2">
            <label className="inline-block cursor-pointer rounded-xl bg-card-2 px-4 py-2.5 text-sm font-semibold hover:bg-line">
              {uploading ? "Yuklanmoqda..." : hasImage ? "Rasmni almashtirish" : "Rasm yuklash"}
              <input type="file" accept="image/*" className="hidden" disabled={uploading}
                onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            </label>
            {hasImage && <button onClick={clearImage} className="block text-xs text-muted">Rasmni olib tashlash</button>}
          </div>
        </div>

        <Label text="Nomi"><input value={form.name} onChange={(e) => set("name", e.target.value)} className={inputCls} placeholder="Pepperoni" /></Label>
        <Label text="Tarkibi / tavsif">
          <textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={2} className={inputCls} placeholder="Pepperoni, motsarella, pomidor sousi" />
        </Label>
        <Label text="Bo'lim">
          <Select value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.emoji} {c.name}</option>)}
          </Select>
        </Label>

        <div>
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">O&apos;lcham va narxlar</span>
          <div className="space-y-2">
            {form.sizes.map((s, i) => (
              <div key={i} className="flex gap-2">
                <input value={s.label} onChange={(e) => set("sizes", form.sizes.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                  className={inputCls} placeholder={form.sizes.length > 1 ? "30 sm" : "O'lcham (ixtiyoriy)"} />
                <input value={s.price} inputMode="numeric" onChange={(e) => set("sizes", form.sizes.map((x, j) => (j === i ? { ...x, price: e.target.value.replace(/\D/g, "") } : x)))}
                  className={`${inputCls} w-36`} placeholder="Narx" />
                {form.sizes.length > 1 && (
                  <button onClick={() => set("sizes", form.sizes.filter((_, j) => j !== i))} className="px-2 text-muted" aria-label="O'chirish">✕</button>
                )}
              </div>
            ))}
          </div>
          {form.sizes.length < 6 && (
            <button onClick={() => set("sizes", [...form.sizes, { label: "", price: "" }])} className="mt-2 text-sm text-brand">+ O&apos;lcham qo&apos;shish</button>
          )}
        </div>

        <Label text="Chegirma (%) — ixtiyoriy, 0–90">
          <input
            value={form.discountPercent}
            inputMode="numeric"
            onChange={(e) => { const n = Math.min(90, Number(e.target.value.replace(/\D/g, "")) || 0); set("discountPercent", n ? String(n) : ""); }}
            className={inputCls}
            placeholder="0"
          />
        </Label>

        <Toggle checked={form.available} onChange={(v) => set("available", v)} label="Sotuvda bor" />
        <ErrorText text={error} />
        <div className="flex gap-2">
          {product._id && <Button variant="danger" onClick={remove}>O&apos;chirish</Button>}
          <Button onClick={save} disabled={saving || uploading} className="flex-1">{saving ? "Saqlanmoqda..." : "Saqlash"}</Button>
        </div>
      </div>
    </Modal>
    {confirmUI}
    </>
  );
}
