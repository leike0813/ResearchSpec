import { useToastStore } from "./toast";

export function ToastViewport() {
  const items = useToastStore((s) => s.items);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div className="toast-region" aria-live="polite">
      {items.length === 0 ? (
        <div id="toast" className="toast-pill" role="status" hidden />
      ) : (
        items.map((item, idx) => (
          <div
            key={item.id}
            id={idx === items.length - 1 ? "toast" : undefined}
            className="toast-pill"
            role="status"
          >
            <span>{item.message}</span>
            {item.onUndo && (
              <button
                type="button"
                className="toast-undo"
                onClick={() => {
                  dismiss(item.id);
                  item.onUndo?.();
                }}
              >
                {item.undoLabel ?? "撤销"}
              </button>
            )}
          </div>
        ))
      )}
    </div>
  );
}
