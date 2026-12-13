import { useEffect, useRef, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

/** The search is a shallow drawer under the header: lined, with a wooden front and two knobs. */
export function SearchDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    field.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close.current();
      back?.focus();
    };
    const away = (e: PointerEvent) => {
      if (!(e.target as Element).closest("header")) close.current();
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", away);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", away);
    };
  }, [open]);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("busca")).trim();
    onClose();
    navigate(q ? `/arara?busca=${encodeURIComponent(q)}` : "/arara");
  };

  return (
    <div ref={box} id="gaveta-busca" className="drawer" data-open={open} {...(open ? {} : { inert: "" })}>
      <form role="search" onSubmit={submit} className="drawer-box">
        <div className="gingham drawer-lining">
          <div className="container flex items-end gap-3 pb-7 pt-5 md:gap-4">
            <label className="min-w-0 flex-1 md:max-w-xl">
              <span className="panel mb-1.5 inline-block px-2 py-0.5 text-[15px] font-semibold">O que você procura?</span>
              <input ref={field} name="busca" type="search" className="field text-[18px]" placeholder="couro, linho, óculos" enterKeyHint="search" autoComplete="off" maxLength={80} />
            </label>
            <button className="btn-ink shrink-0">Buscar</button>
          </div>
        </div>
        <div className="drawer-front" aria-hidden><i /><i /></div>
      </form>
    </div>
  );
}
