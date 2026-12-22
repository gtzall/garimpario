import { useEffect } from "react";

import { ORIGIN, fullTitle, type PageSeo } from "@shared/pages";

function setMeta(selector: string, attr: string, value: string) {
  document.head.querySelector(selector)?.setAttribute(attr, value);
}

/** Per-page title, description, share picture, canonical and optional JSON-LD. The server writes the same head: server/pages.ts. */
export function Seo({ title, description, path, image = "/og-image.jpg", jsonLd, noindex }: PageSeo & { path: string; jsonLd?: object }) {
  const ld = jsonLd ? JSON.stringify(jsonLd) : "";
  useEffect(() => {
    const full = fullTitle(title);
    document.title = full;
    setMeta('meta[name="description"]', "content", description);
    setMeta('link[rel="canonical"]', "href", ORIGIN + path);
    setMeta('meta[property="og:title"]', "content", full);
    setMeta('meta[property="og:description"]', "content", description);
    setMeta('meta[property="og:url"]', "content", ORIGIN + path);
    setMeta('meta[property="og:image"]', "content", ORIGIN + image);

    let robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (noindex) {
      if (!robots) {
        robots = document.createElement("meta");
        robots.name = "robots";
        document.head.appendChild(robots);
      }
      robots.content = "noindex";
    } else robots?.remove();

    let script: HTMLScriptElement | null = null;
    if (ld) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      script.text = ld;
      document.head.appendChild(script);
    }
    return () => script?.remove();
  }, [title, description, path, image, ld, noindex]);
  return null;
}
