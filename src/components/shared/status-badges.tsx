"use client";

import { Badge } from "@/components/ui/badge";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  getSlaBadgeVariant,
  getSlaMetrics,
  type SlaMode,
  type SlaTicketInput,
} from "@/lib/sla";
import type { TicketPriority, TicketStatus } from "@/types/database";
import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";

export function StatusBadge({ status }: { status: TicketStatus }) {
  const variantMap: Record<
    TicketStatus,
    "default" | "secondary" | "accent" | "info" | "safe" | "destructive" | "warning"
  > = {
    NEW: "default",
    ACCEPTED: "info",
    IN_PROGRESS: "warning",
    COMPLETED: "safe",
    REJECTED: "destructive",
  };
  return <Badge variant={variantMap[status]}>{STATUS_LABELS[status]}</Badge>;
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  const variantMap: Record<
    TicketPriority,
    "overdue" | "warning" | "secondary" | "outline"
  > = {
    EMERGENCY: "overdue",
    HIGH: "warning",
    MEDIUM: "secondary",
    LOW: "outline",
  };
  return (
    <Badge variant={variantMap[priority]}>{PRIORITY_LABELS[priority]}</Badge>
  );
}

export function SlaBadge({
  ticket,
  nowMs,
  slaMode = "CALENDAR",
}: {
  ticket: SlaTicketInput;
  nowMs?: number;
  slaMode?: SlaMode;
}) {
  const sla = getSlaMetrics(ticket, nowMs, slaMode);
  if (ticket.status === "REJECTED") {
    return (
      <Badge variant="secondary" className="font-mono text-[11px]">
        <Clock className="h-3 w-3" />
        {sla.countdownText}
      </Badge>
    );
  }
  const variant = getSlaBadgeVariant(sla.health);
  const Icon =
    sla.health === "OVERDUE" || sla.health === "COMPLETED_LATE"
      ? AlertTriangle
      : sla.health === "COMPLETED_ONTIME"
        ? CheckCircle2
        : Clock;

  return (
    <Badge variant={variant} className="font-mono text-[11px]">
      <Icon className="h-3 w-3" />
      {sla.countdownText}
    </Badge>
  );
}
