import { autoUpdate, flip, offset, shift, useFloating, type VirtualElement } from "@floating-ui/react-dom";
import { Pencil } from "lucide-react";
import { useEffect } from "react";

interface FloatingSelectionBarProps {
  id?: string;
  open: boolean;
  label?: string;
  getReferenceRect: () => DOMRect | null;
  onActivate(): void;
  onBlurEmpty?: () => void;
}

export function FloatingSelectionBar({
  id = "selection-action",
  open,
  label = "添加批注",
  getReferenceRect,
  onActivate,
  onBlurEmpty,
}: FloatingSelectionBarProps) {
  const { refs, floatingStyles, update } = useFloating({
    open,
    placement: "bottom",
    strategy: "fixed",
    middleware: [offset(8), flip({ padding: 12 }), shift({ padding: 12 })],
    whileElementsMounted: autoUpdate,
  });

  useEffect(() => {
    if (!open) return;
    const virtualEl: VirtualElement = {
      getBoundingClientRect() {
        return getReferenceRect() ?? new DOMRect(-9999, -9999, 0, 0);
      },
    };
    refs.setReference(virtualEl);
    update();
  }, [open, getReferenceRect, refs, update]);

  return (
    <button
      ref={refs.setFloating}
      id={id}
      type="button"
      className="selection-toolbar-btn"
      hidden={!open}
      style={open ? floatingStyles : undefined}
      onPointerDown={(event) => event.preventDefault()}
      onBlur={() => onBlurEmpty?.()}
      onClick={onActivate}
    >
      <Pencil size={13} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
