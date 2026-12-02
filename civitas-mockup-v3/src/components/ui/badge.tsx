import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        accent: "border-transparent bg-accent text-accent-foreground",
        info: "border-transparent bg-info/15 text-primary",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground",
        outline: "text-foreground bg-card",
        safe: "border-sla-safe/30 bg-sla-safe/10 text-sla-safe",
        warning: "border-sla-warning/30 bg-sla-warning/10 text-sla-warning",
        overdue: "border-sla-overdue/30 bg-sla-overdue/10 text-sla-overdue",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
