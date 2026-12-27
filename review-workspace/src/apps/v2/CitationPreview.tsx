import { autoUpdate, flip, offset, shift, useFloating } from "@floating-ui/react-dom";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { ReviewBlock } from "../../core/types";

export function CitationPreview({ target, onJump, children }: {
  target: ReviewBlock;
  onJump(id: string): void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const timer = useRef(0);
  const touch = useRef(false);
  const { refs, floatingStyles } = useFloating<HTMLElement>({
    placement: "bottom-start", strategy: "fixed", transform: false,
    middleware: [offset(6), flip(), shift({ padding: 8 })], whileElementsMounted: autoUpdate,
  });
  const show = () => { clearTimeout(timer.current); setOpen(true); };
  const hide = () => { clearTimeout(timer.current); setOpen(false); };

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!refs.floating.current?.contains(e.target as Node) && !refs.reference.current?.contains(e.target as Node)) hide();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (refs.floating.current?.contains(document.activeElement))
          refs.reference.current?.querySelector<HTMLElement>("[data-block-wrap]")?.focus({ preventScroll: true });
        hide();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open, refs]);

  return (
    <span ref={refs.setReference}
      onPointerEnter={e => { if (e.pointerType !== "touch" && !e.buttons) show(); }}
      onPointerLeave={e => {
        if (e.pointerType !== "touch" && !e.currentTarget.contains(document.activeElement) && !refs.floating.current?.contains(document.activeElement))
          timer.current = window.setTimeout(hide, 200);
      }}
      onPointerDownCapture={e => { touch.current = e.pointerType === "touch"; }}
      onFocus={show}
      onBlur={e => {
        if (!refs.floating.current?.contains(e.relatedTarget) && !e.currentTarget.contains(e.relatedTarget)) hide();
      }}
      onClickCapture={e => {
        if (refs.floating.current?.contains(e.target as Node)) return;
        if (touch.current && e.detail && window.getSelection()?.isCollapsed) {
          e.stopPropagation();
          show();
        } else hide();
      }}
      onKeyDown={e => {
        if (open && e.key === "Tab" && !e.shiftKey && e.currentTarget.contains(e.target as Node)) {
          e.preventDefault();
          refs.floating.current?.querySelector("button")?.focus();
        } else if (e.currentTarget.contains(e.target as Node) && (e.key === "Enter" || e.key === " ")) hide();
      }}
    >
      {children}
      {open && createPortal(
        <div className="floating-menu" role="dialog" aria-label="参考文献预览" style={floatingStyles}
          ref={refs.setFloating} onPointerEnter={show}>
          <div style={{ maxHeight: "36vh", overflow: "auto", overflowWrap: "anywhere", padding: 6 }}>{target.text}</div>
          <button className="btn btn-primary btn-sm" type="button" onClick={() => { hide(); onJump(target.id); }}>前往参考文献</button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => {
            hide();
            refs.reference.current?.querySelector<HTMLElement>("[data-block-wrap]")?.click();
          }}>引用批注</button>
        </div>, document.body)}
    </span>
  );
}
