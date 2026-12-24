import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

export interface ShortcutEntry {
  action: string;
  keys: string;
}

interface ShortcutsDialogProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  shortcuts: readonly ShortcutEntry[];
}

export function ShortcutsDialog({ open, onOpenChange, shortcuts }: ShortcutsDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="rs-dialog-overlay" />
        <Dialog.Content className="rs-dialog-content">
          <div className="rs-dialog-head">
            <Dialog.Title className="rs-dialog-title">键盘快捷键</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="icon-btn" aria-label="关闭">
                <X size={15} />
              </button>
            </Dialog.Close>
          </div>
          <div className="rs-dialog-body">
            <div className="shortcut-grid">
              {shortcuts.map((item) => (
                <div key={item.action} style={{ display: "contents" }}>
                  <span>{item.action}</span>
                  <kbd className="shortcut-kbd">{item.keys}</kbd>
                </div>
              ))}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
