import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // "X-Powered-By: Next.js" sarlavhasini olib tashlaymiz (xavfsizlik/Best Practices).
  poweredByHeader: false,
  // Cloudinary rasmlarini kelajakda next/image bilan optimallashtirsa bo'ladi.
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
};

export default nextConfig;
