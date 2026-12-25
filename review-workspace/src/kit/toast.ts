import { create } from "zustand";

export interface ToastItem {
  id: number;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

interface ToastState {
  items: ToastItem[];
  push(message: string, options?: { undo?: () => void; undoLabel?: string; durationMs?: number }): void;
  dismiss(id: number): void;
}

let nextToastId = 1;
const timers = new Map<number, ReturnType<typeof setTimeout>>();

export const useToastStore = create<ToastState>((set, get) => ({
  items: [],
  push(message, options) {
    const id = nextToastId++;
    const duration = options?.durationMs ?? (options?.undo ? 5200 : 3400);
    set((state) => ({
      items: [...state.items.slice(-2), { id, message, undoLabel: options?.undoLabel ?? "撤销", onUndo: options?.undo }],
    }));
    const timer = setTimeout(() => {
      timers.delete(id);
      get().dismiss(id);
    }, duration);
    timers.set(id, timer);
  },
  dismiss(id) {
    const timer = timers.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.delete(id);
    }
    set((state) => ({ items: state.items.filter((item) => item.id !== id) }));
  },
}));

export function notifyToast(message: string, options?: { undo?: () => void; undoLabel?: string; durationMs?: number }): void {
  useToastStore.getState().push(message, options);
}
