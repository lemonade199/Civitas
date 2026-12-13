import {
  AlertTriangle,
  ArrowUp,
  CheckCircle2,
  ClipboardCheck,
  FileClock,
  Flame,
  Wrench,
  XCircle,
} from "lucide-react";
import { SlaHealth, TicketPriority, TicketStatus } from "../types/civitas";
import { PRIORITY_LABELS, STATUS_LABELS } from "../lib/sla";

export function TicketStatusText({ status }: { status: TicketStatus }) {
  const config: Record<
    TicketStatus,
    { classes: string; icon: typeof FileClock }
  > = {
    NEW: {
      classes: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
      icon: FileClock,
    },
    ACCEPTED: {
      classes: "bg-[#EEF2FF] text-[#293A80] border-[#C7D2FE]",
      icon: ClipboardCheck,
    },
    IN_PROGRESS: {
      classes: "bg-[#FFF8EB] text-[#B45309] border-[#F8D08B]",
      icon: Wrench,
    },
    COMPLETED: {
      classes: "bg-[#ECFDF3] text-[#11683F] border-[#A6E3C3]",
      icon: CheckCircle2,
    },
    REJECTED: {
      classes: "bg-[#FEF2F2] text-[#B42318] border-[#FECACA]",
      icon: XCircle,
    },
  };
  const { classes, icon: Icon } = config[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold leading-none whitespace-nowrap ${classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}

export function PriorityText({ priority }: { priority: TicketPriority }) {
  const config: Record<
    TicketPriority,
    { classes: string; dotColor?: string }
  > = {
    EMERGENCY: {
      classes:
        "bg-[#FEF3F2] text-[#B42318] border-[#F3B4AF] border-l-[#D92D20] font-bold",
    },
    HIGH: {
      classes:
        "bg-[#FFF4E5] text-[#9A4E04] border-[#F5C686] border-l-[#E67E00] font-bold",
    },
    MEDIUM: {
      classes:
        "bg-[#EEF3FC] text-[#1D3270] border-[#BDD0F2] border-l-[#293A80] font-semibold",
      dotColor: "bg-[#293A80]",
    },
    LOW: {
      classes:
        "bg-[#F1F5F9] text-[#334155] border-[#CBD5E1] border-l-[#64748B] font-semibold",
      dotColor: "bg-[#64748B]",
    },
  };

  const style = config[priority];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border border-l-[3px] px-2.5 py-1 text-xs leading-none tracking-tight whitespace-nowrap ${style.classes}`}
    >
      {priority === "EMERGENCY" ? (
        <Flame className="h-3.5 w-3.5 shrink-0 text-[#D92D20]" aria-hidden="true" />
      ) : priority === "HIGH" ? (
        <ArrowUp className="h-3.5 w-3.5 shrink-0 text-[#D97706]" aria-hidden="true" />
      ) : (
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dotColor}`}
          aria-hidden="true"
        />
      )}
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

export function SlaHealthText({
  health,
  label,
}: {
  health: SlaHealth;
  label: string;
}) {
  const styleMap: Record<
    SlaHealth,
    { classes: string; icon: typeof CheckCircle2 }
  > = {
    SAFE: {
      classes: "bg-[#ECFDF3] text-[#11683F] border-[#A6E3C3] font-semibold",
      icon: CheckCircle2,
    },
    COMPLETED_ONTIME: {
      classes: "bg-[#ECFDF3] text-[#11683F] border-[#A6E3C3] font-semibold",
      icon: CheckCircle2,
    },
    WARNING: {
      classes: "bg-[#FFF8EB] text-[#B45309] border-[#F8D08B] font-semibold",
      icon: AlertTriangle,
    },
    OVERDUE: {
      classes: "bg-[#FEF3F2] text-[#B42318] border-[#F3B4AF] font-bold",
      icon: AlertTriangle,
    },
    COMPLETED_LATE: {
      classes: "bg-[#FEF3F2] text-[#B42318] border-[#F3B4AF] font-bold",
      icon: AlertTriangle,
    },
  };

  const { classes, icon: Icon } = styleMap[health];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs leading-none whitespace-nowrap tabular-nums ${classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}
