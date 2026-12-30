import type { Metadata } from "next";
import SwaggerView from "./SwaggerView";

export const metadata: Metadata = {
  title: "API hujjati — GoGo Pizza",
  description: "GoGo Pizza public API (OpenAPI 3.1) interaktiv hujjati.",
  robots: { index: false, follow: false },
};

export default function ApiDocsPage() {
  return <SwaggerView />;
}
