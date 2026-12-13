import { useEffect, useRef, type RefObject } from "react";

/** While open: Tab stays inside the box, Escape closes, the page behind does not scroll, focus goes back on close. */
export function useFocusTrap(open: boolean, box: RefObject<HTMLElement>, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    if (!box.current?.contains(back)) box.current?.querySelector<HTMLElement>("a,button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // or the same key press would also cancel a question that closing opens
        e.preventDefault();
        return close.current();
      }
      if (e.key !== "Tab" || !box.current) return;
      const items = [...box.current.querySelectorAll<HTMLElement>("a,button,input,select,textarea")].filter((el) => el.offsetWidth > 0 && !el.matches(":disabled"));
      const edge = e.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge || !box.current.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? items[items.length - 1] : items[0])?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      back?.focus();
    };
  }, [open, box]);
}
