import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker uchun: minimal, mustaqil server (node_modules'siz) `.next/standalone` ichida.
  // Vercel bu sozlamani e'tiborsiz qoldiradi, shuning uchun deploy'ga ta'sir qilmaydi.
  output: "standalone",
  // "X-Powered-By: Next.js" sarlavhasini olib tashlaymiz (xavfsizlik/Best Practices).
  poweredByHeader: false,
  // Cloudinary rasmlarini kelajakda next/image bilan optimallashtirsa bo'ladi.
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
};

export default nextConfig;
