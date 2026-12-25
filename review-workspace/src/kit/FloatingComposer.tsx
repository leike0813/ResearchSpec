import { autoUpdate, flip, limitShift, offset, shift, useFloating, type VirtualElement } from "@floating-ui/react-dom";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";

interface RangeControlsProps {
  visible: boolean;
  statusText: string;
  showDragTip: boolean;
  canWhole: boolean;
  canReset: boolean;
  onWhole(): void;
  onReselect(): void;
  onReset(): void;
}

interface FloatingComposerProps {
  open: boolean;
  locationLabel: string;
  quote: string;
  body: string;
  canSubmit: boolean;
  rangeControls?: RangeControlsProps;
  getReferenceRect: () => DOMRect | null;
  onBodyChange(value: string): void;
  onSubmit(): void;
  onCancel(): void;
}

export function FloatingComposer({
  open,
  locationLabel,
  quote,
  body,
  canSubmit,
  rangeControls,
  getReferenceRect,
  onBodyChange,
  onSubmit,
  onCancel,
}: FloatingComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { refs, floatingStyles, update } = useFloating({
    open,
    placement: "bottom-start",
    strategy: "fixed",
    middleware: [
      offset(10),
      flip({ fallbackPlacements: ["top-start", "right-start", "left-start"], padding: 12 }),
      shift({ padding: 12, limiter: limitShift() }),
    ],
    whileElementsMounted: autoUpdate,
  });

  useEffect(() => {
    if (!open) return;
    const virtualEl: VirtualElement = {
      getBoundingClientRect() {
        return getReferenceRect() ?? new DOMRect(120, 120, 10, 18);
      },
    };
    refs.setReference(virtualEl);
    update();
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  }, [open, getReferenceRect, refs, update]);

  if (!open) return null;

  return (
    <div
      ref={refs.setFloating}
      id="composer"
      role="dialog"
      aria-label="编辑批注"
      data-open="true"
      className="floating-composer"
      style={floatingStyles}
    >
      <div className="composer-head">
        <div className="rs-row" style={{ minWidth: 0, gap: "6px" }}>
          <span className="badge badge-user">我的批注</span>
          <span className="rs-truncate rs-meta" id="composer-loc">
            {locationLabel}
          </span>
        </div>
        <button type="button" className="icon-btn icon-btn-xs" id="composer-x" aria-label="取消批注" onClick={onCancel}>
          <X size={14} />
        </button>
      </div>

      <div className="composer-quote rs-clamp-2" id="excerpt">
        {quote || "整段批注"}
      </div>

      {rangeControls && rangeControls.visible && (
        <div className="composer-range">
          <div className="composer-range-row">
            <span id="range-status">{rangeControls.statusText}</span>
            <div className="rs-row" style={{ gap: "4px" }}>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                id="composer-whole"
                disabled={!rangeControls.canWhole}
                onClick={rangeControls.onWhole}
              >
                整段
              </button>
              <button type="button" className="btn btn-ghost btn-xs" id="composer-reselect" onClick={rangeControls.onReselect}>
                重选
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                id="composer-range-reset"
                disabled={!rangeControls.canReset}
                onClick={rangeControls.onReset}
              >
                还原
              </button>
            </div>
          </div>
          {rangeControls.showDragTip && (
            <div className="rs-meta" id="range-drag-tip">
              拖动高亮两端或按 ← / → 微调范围
            </div>
          )}
        </div>
      )}

      <div className="composer-field">
        <textarea
          ref={textareaRef}
          id="body"
          aria-label="批注正文"
          placeholder="输入审阅意见或修改建议…"
          value={body}
          onChange={(event) => onBodyChange(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              if (canSubmit) onSubmit();
            } else if (event.key === "Escape") {
              event.preventDefault();
              onCancel();
            }
          }}
        />
      </div>

      <div className="composer-foot">
        <span className="kbd-hint">⌘/Ctrl + Enter</span>
        <div className="rs-row" style={{ gap: "6px" }}>
          <button type="button" className="btn btn-secondary btn-sm" id="cancel" onClick={onCancel}>
            取消
          </button>
          <button type="button" className="btn btn-primary btn-sm" id="confirm" disabled={!canSubmit} onClick={onSubmit}>
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
