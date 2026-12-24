import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { applyThemeToDom, loadSavedTheme, RS_THEMES, type ThemeId } from "../core/storage";

export function ThemeSwitcher() {
  const [theme, setTheme] = useState<ThemeId>(() => loadSavedTheme());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    applyThemeToDom(theme, false);
  }, [theme]);

  const activeMeta = RS_THEMES.find((item) => item.id === theme) ?? RS_THEMES[0]!;

  const selectTheme = (next: ThemeId) => {
    const applied = applyThemeToDom(next, true);
    setTheme(applied);
    setOpen(false);
  };

  return (
    <DropdownMenu.Root open={open} onOpenChange={setOpen}>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="theme-btn"
          id="themeMenuBtn"
          aria-label="切换界面主题风格"
          title="切换界面主题风格"
          onClick={(event) => {
            if (event.detail === 0) setOpen((prev) => !prev);
          }}
        >
          <span className="swatch-strip" aria-hidden="true">
            {[1, 2, 3, 4].map((idx) => (
              <span
                key={idx}
                className="swatch-dot"
                style={{ background: `var(--swatch-${theme}-${idx})` }}
              />
            ))}
          </span>
          <span className="hide-narrow">{activeMeta.label}</span>
          <ChevronDown size={13} aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          id="themeMenu"
          className="dropdown-content"
          sideOffset={6}
          align="end"
          aria-label="选择主题风格"
        >
          {RS_THEMES.map((item) => {
            const active = item.id === theme;
            return (
              <DropdownMenu.Item
                key={item.id}
                className="theme-opt"
                data-theme-opt={item.id}
                aria-pressed={active}
                onSelect={() => selectTheme(item.id)}
              >
                <span className="theme-opt-main">
                  <span className="theme-opt-name">{item.label}</span>
                  <span className="theme-opt-tag">{item.tag}</span>
                </span>
                <span className="theme-opt-right">
                  <span className="swatch-strip is-lg" aria-hidden="true">
                    {[1, 2, 3, 4].map((idx) => (
                      <span
                        key={idx}
                        className="swatch-dot"
                        style={{ background: `var(--swatch-${item.id}-${idx})` }}
                      />
                    ))}
                  </span>
                  <span className="theme-check" aria-hidden="true">
                    {active ? <Check size={14} /> : null}
                  </span>
                </span>
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
