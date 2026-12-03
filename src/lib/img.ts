// Mahsulot rasmini yechish: yangi (Cloudinary) yoki legacy (bazadagi imageId)

type ImageFields = { imageUrl?: string | null; imageId?: string | null };

/** Cloudinary yetkazish URL'iga transformatsiya qo'shadi (format/sifat avtomatik, eniga cheklov) */
export function cloudinaryThumb(url: string, width = 600): string {
  if (!url.includes("/upload/")) return url;
  // Transformatsiya allaqachon qo'shilgan bo'lsa, qayta qo'shmaymiz
  if (/\/upload\/[^/]*[,_](?:w|q|f)_/.test(url)) return url;
  return url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`);
}

/** Mahsulot uchun ko'rsatiladigan rasm manzili (yo'q bo'lsa null) */
export function productImage(p: ImageFields, width = 600): string | null {
  if (p.imageUrl) return cloudinaryThumb(p.imageUrl, width);
  if (p.imageId) return `/api/images/${p.imageId}`;
  return null;
}
