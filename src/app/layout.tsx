import type { Metadata, Viewport } from "next";
import "./globals.css";

const SITE_URL = (process.env.APP_URL || "https://gogo-pizza-beta.vercel.app").replace(/\/$/, "");
const SITE_NAME = "GoGo Pizza Zafarobod";
const DESCRIPTION =
  "GoGo Pizza Zafarobod — issiq va yangi pitsa hamda fast food. Onlayn buyurtma bering, biz tez yetkazib beramiz. Telegramsiz ham, to'g'ridan-to'g'ri saytdan.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — pitsa va fast food yetkazib berish`,
    template: `%s — ${SITE_NAME}`,
  },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["pitsa", "pizza", "fast food", "yetkazib berish", "Zafarobod", "GoGo Pizza", "buyurtma", "online buyurtma"],
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "food",
  alternates: { canonical: "/" },
  formatDetection: { telephone: true, address: true, email: false },
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    locale: "uz_UZ",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} — pitsa va fast food yetkazib berish`,
    description: DESCRIPTION,
    images: [{ url: "/icon-512.png", width: 512, height: 512, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary",
    title: `${SITE_NAME} — pitsa va fast food yetkazib berish`,
    description: DESCRIPTION,
    images: ["/icon-512.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b0b0b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="uz" suppressHydrationWarning>
      <body className="antialiased">{children}</body>
    </html>
  );
}
