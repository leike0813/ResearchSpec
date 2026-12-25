import * as Tooltip from "@radix-ui/react-tooltip";
import type { ButtonHTMLAttributes, ReactNode } from "react";

interface TooltipButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  shortcut?: string;
  children: ReactNode;
}

export function TooltipButton({ label, shortcut, children, ...rest }: TooltipButtonProps) {
  return (
    <Tooltip.Root delayDuration={380}>
      <Tooltip.Trigger asChild>
        <button type="button" aria-label={rest["aria-label"] ?? label} {...rest}>
          {children}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="rs-tooltip" sideOffset={6}>
          <span>{label}</span>
          {shortcut ? <kbd className="rs-tooltip-kbd">{shortcut}</kbd> : null}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
