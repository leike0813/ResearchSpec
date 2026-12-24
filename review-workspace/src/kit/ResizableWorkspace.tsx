import { useCallback, useEffect, useState, type ReactNode } from "react";
import { loadUiPrefs, saveUiPrefs } from "../core/storage";

interface MobileNavItem {
  id: string;
  label: string;
  icon: ReactNode;
  active: boolean;
  onClick(): void;
}

interface ResizableWorkspaceProps {
  id?: string;
  prefsScope: string;
  defaultLeftWidth?: number;
  defaultRightWidth?: number;
  leftOpen: boolean;
  rightOpen: boolean;
  isNarrow: boolean;
  onCloseMobileDrawers(): void;
  leftPane: ReactNode;
  centerPane: ReactNode;
  rightPane: ReactNode;
  mobileNav?: MobileNavItem[];
  leftAriaLabel: string;
  centerAriaLabel: string;
  rightAriaLabel: string;
  leftId?: string;
  rightId?: string;
}

export function ResizableWorkspace({
  id = "layout",
  prefsScope,
  defaultLeftWidth = 256,
  defaultRightWidth = 384,
  leftOpen,
  rightOpen,
  isNarrow,
  onCloseMobileDrawers,
  leftPane,
  centerPane,
  rightPane,
  mobileNav,
  leftAriaLabel,
  centerAriaLabel,
  rightAriaLabel,
  leftId = "left",
  rightId = "right",
}: ResizableWorkspaceProps) {
  const [widths, setWidths] = useState<{ left: number; right: number }>(() => {
    const prefs = loadUiPrefs(prefsScope);
    return {
      left: prefs.leftWidth ?? defaultLeftWidth,
      right: prefs.rightWidth ?? defaultRightWidth,
    };
  });
  const [draggingSide, setDraggingSide] = useState<"left" | "right" | null>(null);

  useEffect(() => {
    document.documentElement.style.setProperty("--left-w", `${widths.left}px`);
    document.documentElement.style.setProperty("--right-w", `${widths.right}px`);
  }, [widths]);

  const startResize = useCallback(
    (side: "left" | "right", event: React.PointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      const target = event.currentTarget;
      target.setPointerCapture(event.pointerId);
      setDraggingSide(side);
      const onMove = (ev: PointerEvent) => {
        setWidths((prev) => {
          const next =
            side === "left"
              ? { ...prev, left: Math.round(Math.max(196, Math.min(window.innerWidth * 0.3, ev.clientX))) }
              : { ...prev, right: Math.round(Math.max(300, Math.min(window.innerWidth * 0.4, window.innerWidth - ev.clientX))) };
          return next;
        });
      };
      const onUp = () => {
        setDraggingSide(null);
        target.removeEventListener("pointermove", onMove);
        target.removeEventListener("pointerup", onUp);
        target.removeEventListener("lostpointercapture", onUp);
        setWidths((latest) => {
          const current = loadUiPrefs(prefsScope);
          saveUiPrefs(prefsScope, { ...current, leftWidth: latest.left, rightWidth: latest.right });
          return latest;
        });
      };
      target.addEventListener("pointermove", onMove);
      target.addEventListener("pointerup", onUp);
      target.addEventListener("lostpointercapture", onUp);
    },
    [prefsScope],
  );

  const resetWidth = useCallback(
    (side: "left" | "right") => {
      setWidths((prev) => {
        const next = side === "left" ? { ...prev, left: defaultLeftWidth } : { ...prev, right: defaultRightWidth };
        const current = loadUiPrefs(prefsScope);
        saveUiPrefs(prefsScope, { ...current, leftWidth: next.left, rightWidth: next.right });
        return next;
      });
    },
    [defaultLeftWidth, defaultRightWidth, prefsScope],
  );

  const showScrim = isNarrow && (leftOpen || rightOpen);

  return (
    <>
      <div
        id={id}
        className={`rs-workspace${!isNarrow && !leftOpen ? " left-hidden" : ""}${!isNarrow && !rightOpen ? " right-hidden" : ""}`}
      >
        {showScrim && <div className="mobile-drawer-scrim" onClick={onCloseMobileDrawers} />}

        <aside
          id={leftId}
          className="rs-left-pane"
          aria-label={leftAriaLabel}
          hidden={isNarrow && !leftOpen}
        >
          {leftPane}
          <div
            className={`rs-grip${draggingSide === "left" ? " is-dragging" : ""}`}
            aria-hidden="true"
            title="拖动调整宽度，双击恢复默认"
            onPointerDown={(event) => startResize("left", event)}
            onDoubleClick={() => resetWidth("left")}
          />
        </aside>

        <main className="rs-center-pane" aria-label={centerAriaLabel}>
          {centerPane}
        </main>

        <aside
          id={rightId}
          className="rs-right-pane"
          aria-label={rightAriaLabel}
          hidden={isNarrow && !rightOpen}
        >
          <div
            className={`rs-grip${draggingSide === "right" ? " is-dragging" : ""}`}
            aria-hidden="true"
            title="拖动调整宽度，双击恢复默认"
            onPointerDown={(event) => startResize("right", event)}
            onDoubleClick={() => resetWidth("right")}
          />
          {rightPane}
        </aside>
      </div>

      {isNarrow && mobileNav && mobileNav.length > 0 && (
        <nav className="mobile-bottom-nav" id="mobile-nav" aria-label="移动端视图切换">
          {mobileNav.map((item) => (
            <button
              key={item.id}
              id={item.id}
              type="button"
              className="mobile-nav-btn"
              aria-current={item.active ? "true" : "false"}
              onClick={item.onClick}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      )}
    </>
  );
}
