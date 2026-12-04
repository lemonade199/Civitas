"use client";

import { cn } from "@/lib/utils/cn";

export interface PublicBarChartItem {
  label: string;
  value: number;
  colorClass?: string;
}

export interface PublicTrendPoint {
  key?: string;
  label: string;
  incoming: number;
  resolved: number;
}

export function PublicHorizontalBarChart({
  data,
  emptyMessage = "Belum ada data untuk ditampilkan.",
  ariaLabel = "Grafik distribusi laporan",
}: {
  data: PublicBarChartItem[];
  emptyMessage?: string;
  ariaLabel?: string;
}) {
  const total = data.reduce((acc, item) => acc + item.value, 0);
  if (data.length === 0 || total === 0) {
    return (
      <p className="py-6 text-center text-xs text-muted-foreground">
        {emptyMessage}
      </p>
    );
  }

  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div role="img" aria-label={ariaLabel} className="space-y-3">
      {data.map((item) => {
        const widthPct =
          item.value === 0
            ? 0
            : Math.max(Math.round((item.value / max) * 100), 4);
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-foreground">
                {item.label}
              </span>
              <span className="shrink-0 font-mono text-muted-foreground">
                {item.value}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  item.value === 0
                    ? "bg-transparent"
                    : item.colorClass ?? "bg-primary",
                )}
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function PublicTrendBarChart({
  data,
  ariaLabel = "Grafik tren laporan 7 hari terakhir",
}: {
  data: PublicTrendPoint[];
  ariaLabel?: string;
}) {
  if (data.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-muted-foreground">
        Belum ada data tren untuk ditampilkan.
      </p>
    );
  }

  const maxVal = Math.max(
    ...data.flatMap((d) => [d.incoming, d.resolved]),
    1,
  );

  return (
    <div role="img" aria-label={ariaLabel} className="space-y-3">
      <div className="flex h-40 items-end gap-2 pt-4">
        {data.map((point) => {
          const hIn =
            point.incoming === 0
              ? 0
              : Math.max(Math.round((point.incoming / maxVal) * 100), 6);
          const hRes =
            point.resolved === 0
              ? 0
              : Math.max(Math.round((point.resolved / maxVal) * 100), 6);

          return (
            <div
              key={point.key ?? point.label}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
            >
              <div className="flex h-28 w-full items-end justify-center gap-1">
                <div
                  className={cn(
                    "w-3 rounded-t transition-all",
                    point.incoming > 0 ? "bg-primary/85" : "bg-transparent",
                  )}
                  style={{ height: `${hIn}%` }}
                  title={`${point.label} — Masuk: ${point.incoming}`}
                />
                <div
                  className={cn(
                    "w-3 rounded-t transition-all",
                    point.resolved > 0 ? "bg-sla-safe/85" : "bg-transparent",
                  )}
                  style={{ height: `${hRes}%` }}
                  title={`${point.label} — Selesai: ${point.resolved}`}
                />
              </div>
              <span className="text-[11px] font-medium text-muted-foreground">
                {point.label}
              </span>
              <span className="font-mono text-[10px] text-muted-foreground">
                {point.incoming}/{point.resolved}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-primary/85" />
            Laporan Masuk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-sla-safe/85" />
            Laporan Selesai
          </span>
        </div>
        <span className="text-[11px]">Format angka: Masuk / Selesai</span>
      </div>
      <span className="sr-only">
        {data
          .map(
            (d) =>
              `${d.label}: ${d.incoming} laporan masuk, ${d.resolved} selesai`,
          )
          .join("; ")}
      </span>
    </div>
  );
}
