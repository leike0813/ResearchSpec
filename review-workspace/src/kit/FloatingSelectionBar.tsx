import { autoUpdate, flip, hide, offset, shift, useFloating, type VirtualElement } from "@floating-ui/react-dom";
import { MessageCircle, Pencil } from "lucide-react";
import { useEffect } from "react";

interface FloatingSelectionBarProps {
  id?: string;
  open: boolean;
  contextElement?: HTMLElement | null;
  label?: string;
  getReferenceRect: () => DOMRect | null;
  onActivate(): void;
  onDiscuss?: () => void;
  onBlurEmpty?: () => void;
}

export function FloatingSelectionBar({
  id = "selection-action",
  open,
  contextElement,
  label = "添加批注",
  getReferenceRect,
  onActivate,
  onDiscuss,
  onBlurEmpty,
}: FloatingSelectionBarProps) {
  const boundary = contextElement?.parentElement ?? undefined;
  const { refs, floatingStyles, update, middlewareData } = useFloating({
    open,
    placement: "bottom",
    strategy: "fixed",
    middleware: [
      offset(8),
      flip({ padding: 8, boundary }),
      shift({ padding: 8, boundary, crossAxis: true }),
      contextElement && hide({ boundary }),
    ],
    whileElementsMounted: autoUpdate,
  });

  useEffect(() => {
    if (!open) {
      refs.setReference(null);
      return;
    }
    const virtualEl: VirtualElement = {
      contextElement: contextElement ?? undefined,
      getBoundingClientRect() {
        return getReferenceRect() ?? new DOMRect(-9999, -9999, 0, 0);
      },
    };
    refs.setReference(virtualEl);
    update();
    document.fonts?.addEventListener("loadingdone", update);
    return () => document.fonts?.removeEventListener("loadingdone", update);
  }, [open, contextElement, getReferenceRect, refs, update]);

  const style = middlewareData.hide?.referenceHidden ? { ...floatingStyles, visibility: "hidden" as const } : floatingStyles;

  const trigger = (
    <button
      ref={onDiscuss ? undefined : refs.setFloating}
      id={id}
      type="button"
      className={onDiscuss ? undefined : "selection-toolbar-btn"}
      hidden={!open}
      style={open && !onDiscuss ? style : undefined}
      onPointerDown={(event) => event.preventDefault()}
      onBlur={onDiscuss ? undefined : onBlurEmpty}
      onClick={onActivate}
    >
      <Pencil size={13} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
  if (!onDiscuss) return trigger;
  return (
    <div
      ref={refs.setFloating}
      className="selection-toolbar-btn selection-toolbar"
      hidden={!open}
      style={open ? style : undefined}
      onPointerDown={(event) => event.preventDefault()}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) onBlurEmpty?.(); }}
    >
      {trigger}
      <button id="selection-discuss" type="button" onClick={onDiscuss}>
        <MessageCircle size={13} aria-hidden="true" />讨论
      </button>
    </div>
  );
}
