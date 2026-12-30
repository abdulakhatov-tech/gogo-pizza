"use client";

import { useEffect, useRef } from "react";

// Swagger UI'ni CDN'dan yuklaymiz — bundle'ga og'ir paket qo'shmaslik uchun.
const SWAGGER_VERSION = "5.17.14";
const CSS = `https://unpkg.com/swagger-ui-dist@${SWAGGER_VERSION}/swagger-ui.css`;
const JS = `https://unpkg.com/swagger-ui-dist@${SWAGGER_VERSION}/swagger-ui-bundle.js`;

declare global {
  interface Window {
    SwaggerUIBundle?: (opts: Record<string, unknown>) => unknown;
  }
}

export default function SwaggerView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    // CSS
    if (!document.querySelector(`link[href="${CSS}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = CSS;
      document.head.appendChild(link);
    }

    const render = () => {
      if (!containerRef.current || !window.SwaggerUIBundle) return;
      window.SwaggerUIBundle({
        url: "/openapi.yaml",
        domNode: containerRef.current,
        deepLinking: true,
        tryItOutEnabled: true,
      });
    };

    if (window.SwaggerUIBundle) {
      render();
    } else {
      const script = document.createElement("script");
      script.src = JS;
      script.crossOrigin = "anonymous";
      script.onload = render;
      document.body.appendChild(script);
    }
  }, []);

  return (
    <main style={{ background: "#fff", minHeight: "100vh" }}>
      <div ref={containerRef} />
    </main>
  );
}
