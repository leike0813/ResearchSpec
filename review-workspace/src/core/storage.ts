export type ThemeId = "warm" | "clear" | "ink" | "moss" | "abyss" | "graphite";

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  tag: string;
}

export const RS_THEME_KEY = "researchspec:review-theme:v1";
const RS_PREFS_KEY = "researchspec:review-ui-prefs:v1";

export const RS_THEMES: readonly ThemeMeta[] = [
  { id: "warm", label: "暖纸", tag: "暖羊皮纸 · 陶土" },
  { id: "clear", label: "清纸", tag: "冷白极简 · 钴蓝" },
  { id: "ink", label: "墨线", tag: "黑白印刷 · 朱红" },
  { id: "moss", label: "苔原", tag: "鼠尾草纸 · 苔绿" },
  { id: "abyss", label: "深海", tag: "深海军蓝 · 冰青" },
  { id: "graphite", label: "石墨", tag: "中性石墨 · 玫红" },
];

const THEME_SET = new Set<string>(RS_THEMES.map((t) => t.id));

export function storageGet(key: string): { ok: boolean; value: string | null } {
  try {
    return { ok: true, value: window.localStorage.getItem(key) };
  } catch {
    return { ok: false, value: null };
  }
}

export function storageSet(key: string, value: string): boolean {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function storageRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* Ignore storage errors. */
  }
}

export function loadSavedTheme(): ThemeId {
  const saved = storageGet(RS_THEME_KEY);
  if (saved.ok && saved.value && THEME_SET.has(saved.value)) {
    return saved.value as ThemeId;
  }
  return "warm";
}

export function applyThemeToDom(themeId: ThemeId, persist = true): ThemeId {
  const next: ThemeId = THEME_SET.has(themeId) ? themeId : "warm";
  if (next === "warm") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", next);
  if (persist) storageSet(RS_THEME_KEY, next);
  return next;
}

export interface UiPrefs {
  leftWidth?: number;
  rightWidth?: number;
  paperZoom?: number;
}

export function loadUiPrefs(scope: string): UiPrefs {
  const raw = storageGet(`${RS_PREFS_KEY}:${scope}`);
  if (!raw.ok || !raw.value) return {};
  try {
    const parsed = JSON.parse(raw.value) as unknown;
    if (typeof parsed !== "object" || parsed === null) return {};
    const rec = parsed as Record<string, unknown>;
    return {
      leftWidth: typeof rec.leftWidth === "number" && Number.isFinite(rec.leftWidth) ? rec.leftWidth : undefined,
      rightWidth: typeof rec.rightWidth === "number" && Number.isFinite(rec.rightWidth) ? rec.rightWidth : undefined,
      paperZoom: typeof rec.paperZoom === "number" && Number.isFinite(rec.paperZoom) ? rec.paperZoom : undefined,
    };
  } catch {
    return {};
  }
}

export function saveUiPrefs(scope: string, prefs: UiPrefs): void {
  storageSet(`${RS_PREFS_KEY}:${scope}`, JSON.stringify(prefs));
}

export interface DualChannelSaver {
  schedule(): void;
  flush(): boolean;
  cancel(): void;
}

/**
 * Saves quickly after input pauses (debounceMs) and at least every maxWaitMs
 * during continuous typing, matching the ResearchSpec draft recovery contract.
 */
export function createDualChannelSaver(
  persist: () => boolean,
  debounceMs = 240,
  maxWaitMs = 5000,
): DualChannelSaver {
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let periodicTimer: ReturnType<typeof setTimeout> | null = null;

  const cancel = (): void => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (periodicTimer !== null) {
      clearTimeout(periodicTimer);
      periodicTimer = null;
    }
  };

  const flush = (): boolean => {
    cancel();
    return persist();
  };

  const schedule = (): void => {
    if (debounceTimer !== null) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      flush();
    }, debounceMs);
    if (periodicTimer === null) {
      periodicTimer = setTimeout(() => {
        flush();
      }, maxWaitMs);
    }
  };

  return { schedule, flush, cancel };
}

export function downloadJsonFile(data: unknown, filename: string): void {
  const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    );
  }
  return Promise.resolve(false);
}

export function scrollIntoContainer(
  container: HTMLElement | null,
  target: HTMLElement | null,
  options: { block?: "start" | "center" | "nearest"; behavior?: ScrollBehavior } = {},
): void {
  if (!container || !target) return;
  const block = options.block ?? "center";
  const behavior = options.behavior ?? "auto";
  const cRect = container.getBoundingClientRect();
  const tRect = target.getBoundingClientRect();
  let nextTop = container.scrollTop;
  if (block === "start") {
    nextTop += tRect.top - cRect.top - 16;
  } else if (block === "nearest") {
    if (tRect.top < cRect.top + 8) nextTop += tRect.top - cRect.top - 12;
    else if (tRect.bottom > cRect.bottom - 8) nextTop += tRect.bottom - cRect.bottom + 12;
  } else {
    nextTop += tRect.top - cRect.top - (cRect.height / 2 - tRect.height / 2);
  }
  const maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
  container.scrollTo({ top: Math.max(0, Math.min(maxTop, nextTop)), behavior });
}
