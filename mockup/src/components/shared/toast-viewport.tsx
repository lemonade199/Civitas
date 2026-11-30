"use client";

import { useCivitas } from "@/context/civitas-context";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function ToastViewport() {
  const { toasts, dismissToast } = useCivitas();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((t) => {
        const Icon =
          t.variant === "success"
            ? CheckCircle2
            : t.variant === "warning" || t.variant === "error"
              ? AlertTriangle
              : Info;
        return (
          <div
            key={t.id}
            className={cn(
              "flex items-start gap-3 rounded-lg border bg-card p-3.5 shadow-lg",
              t.variant === "success" && "border-sla-safe/40",
              t.variant === "warning" && "border-sla-warning/40",
              t.variant === "error" && "border-destructive/40",
            )}
          >
            <Icon
              className={cn(
                "mt-0.5 h-4 w-4 shrink-0",
                t.variant === "success" && "text-sla-safe",
                t.variant === "warning" && "text-sla-warning",
                t.variant === "error" && "text-destructive",
                (!t.variant || t.variant === "default") && "text-primary",
              )}
            />
            <div className="flex-1 text-sm">
              <p className="font-semibold text-foreground">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {t.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
