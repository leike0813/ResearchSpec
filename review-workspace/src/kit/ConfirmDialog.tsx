import * as AlertDialog from "@radix-ui/react-alert-dialog";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm(): void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "确认",
  cancelLabel = "取消",
  danger = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="rs-dialog-overlay" />
        <AlertDialog.Content className="rs-dialog-content">
          <div className="rs-dialog-head">
            <AlertDialog.Title className="rs-dialog-title">{title}</AlertDialog.Title>
          </div>
          <div className="rs-dialog-body">
            <AlertDialog.Description className="rs-muted" style={{ margin: 0, fontSize: "13.5px", color: "var(--fg-2)" }}>
              {description}
            </AlertDialog.Description>
          </div>
          <div className="rs-dialog-foot">
            <AlertDialog.Cancel asChild>
              <button type="button" className="btn btn-secondary btn-sm">
                {cancelLabel}
              </button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <button
                type="button"
                className={`btn btn-sm ${danger ? "btn-danger" : "btn-primary"}`}
                onClick={onConfirm}
              >
                {confirmLabel}
              </button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
