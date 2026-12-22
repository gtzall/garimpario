import type { FormEvent } from "react";

/** What was typed in a form, kept in this tab until it is sent: a refresh or a walk to another page loses nothing. Never a password. */
export function draft(key: string, fields: string[]) {
  const read = (): Record<string, string> => {
    try {
      const v: unknown = JSON.parse(sessionStorage.getItem(key) ?? "{}");
      return v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k, t]) => fields.includes(k) && typeof t === "string")) : {};
    } catch {
      return {};
    }
  };
  const keep = (form: HTMLFormElement) => {
    const f = new FormData(form);
    try {
      sessionStorage.setItem(key, JSON.stringify({ ...read(), ...Object.fromEntries(fields.filter((k) => f.has(k)).map((k) => [k, String(f.get(k))])) }));
    } catch {
      // storage blocked: the form simply starts empty again
    }
  };
  const forget = () => {
    try {
      sessionStorage.removeItem(key);
    } catch {
      // storage blocked: there was nothing to forget
    }
  };
  return { read, keep, forget, onInput: (e: FormEvent<HTMLFormElement>) => keep(e.currentTarget) };
}
