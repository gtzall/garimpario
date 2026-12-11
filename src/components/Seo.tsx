import { useEffect } from "react";

const ORIGIN = "https://brecho-brown.vercel.app";

function setMeta(selector: string, attr: string, value: string) {
  document.head.querySelector(selector)?.setAttribute(attr, value);
}

/** Per-page title, description, canonical and optional JSON-LD. */
export function Seo({ title, description, path, jsonLd, noindex }: { title: string; description: string; path: string; jsonLd?: object; noindex?: boolean }) {
  const ld = jsonLd ? JSON.stringify(jsonLd) : "";
  useEffect(() => {
    const full = `${title} | Garimpário`;
    document.title = full;
    setMeta('meta[name="description"]', "content", description);
    setMeta('link[rel="canonical"]', "href", ORIGIN + path);
    setMeta('meta[property="og:title"]', "content", full);
    setMeta('meta[property="og:description"]', "content", description);
    setMeta('meta[property="og:url"]', "content", ORIGIN + path);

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
  }, [title, description, path, ld, noindex]);
  return null;
}
