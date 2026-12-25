import { autoUpdate, flip, offset, shift, useFloating, type VirtualElement } from "@floating-ui/react-dom";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";

export interface FloatingMenuAction {
  id: string;
  badge?: { text: string; tone: "agent" | "user" | "warm" };
  meta?: string;
  label: string;
  primary?: boolean;
  onSelect(): void;
}

interface FloatingOverlapMenuProps {
  open: boolean;
  title: string;
  actions: FloatingMenuAction[];
  anchorRect: DOMRect | null;
  onClose(): void;
}

export function FloatingOverlapMenu({ open, title, actions, anchorRect, onClose }: FloatingOverlapMenuProps) {
  const firstActionRef = useRef<HTMLButtonElement>(null);
  const { refs, floatingStyles, update } = useFloating({
    open,
    placement: "bottom-start",
    strategy: "fixed",
    middleware: [offset(8), flip({ padding: 12 }), shift({ padding: 12 })],
    whileElementsMounted: autoUpdate,
  });

  useEffect(() => {
    if (!open || !anchorRect) return;
    const virtualEl: VirtualElement = {
      getBoundingClientRect() {
        return anchorRect;
      },
    };
    refs.setReference(virtualEl);
    update();
    requestAnimationFrame(() => firstActionRef.current?.focus({ preventScroll: true }));
  }, [open, anchorRect, refs, update]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      const floating = refs.floating.current;
      if (floating && target && !floating.contains(target)) {
        onClose();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, refs.floating]);

  if (!open) return <div id="overlap-menu" hidden />;

  return (
    <div
      ref={refs.setFloating}
      id="overlap-menu"
      className="floating-menu"
      role="menu"
      aria-label={title}
      style={floatingStyles}
    >
      <div className="floating-menu-head">
        <span>{title}</span>
        <button type="button" className="icon-btn icon-btn-xs" aria-label="关闭菜单" onClick={onClose}>
          <X size={13} />
        </button>
      </div>
      {actions.map((action, index) => (
        <button
          key={action.id}
          ref={index === 0 ? firstActionRef : undefined}
          type="button"
          className={action.primary ? "btn btn-primary btn-xs" : "overlap-item-btn"}
          onClick={() => {
            onClose();
            action.onSelect();
          }}
        >
          {action.badge ? (
            <>
              <div className="rs-row" style={{ gap: "6px" }}>
                <span className={`badge badge-${action.badge.tone}`}>{action.badge.text}</span>
                {action.meta ? <span className="rs-meta">{action.meta}</span> : null}
              </div>
              <span className="rs-truncate" style={{ width: "100%" }}>
                {action.label}
              </span>
            </>
          ) : (
            <span>{action.label}</span>
          )}
        </button>
      ))}
    </div>
  );
}
