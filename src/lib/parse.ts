/** "69,90" or "69.90" or "69" in reais to cents; NaN when it is not a price. */
export function parseReais(text: string): number {
  const clean = text.trim().replace(/^R\$\s*/, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return NaN;
  return Math.round(Number(clean) * 100);
}

/** Only same-site paths are allowed as the return target. */
export function safeReturn(raw: string | null): string {
  return raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\") ? raw : "/minha-conta";
}
