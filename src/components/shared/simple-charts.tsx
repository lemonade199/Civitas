"use client";

import { cn } from "@/lib/utils/cn";

export interface BarDatum {
  label: string;
  value: number;
  sublabel?: string;
  colorClass?: string;
}

export function HorizontalBarChart({
  data,
  unit = "",
}: {
  data: BarDatum[];
  unit?: string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-3">
      {data.map((item) => {
        const pct = Math.round((item.value / max) * 100);
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">{item.label}</span>
              <span className="font-mono text-muted-foreground">
                {item.value}
                {unit}
                {item.sublabel ? ` (${item.sublabel})` : ""}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  item.colorClass ?? "bg-primary",
                )}
                style={{ width: `${Math.max(pct, item.value > 0 ? 4 : 0)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export interface TrendPoint {
  label: string;
  incoming: number;
  resolved: number;
}

export function TrendBarChart({ data }: { data: TrendPoint[] }) {
  const max = Math.max(
    ...data.flatMap((d) => [d.incoming, d.resolved]),
    1,
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-primary" />
          Laporan Masuk
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-info" />
          Selesai Ditangani
        </span>
      </div>
      <div className="grid grid-cols-7 items-end gap-2 pt-2 h-40 border-b pb-2">
        {data.map((d) => {
          const hIn = Math.round((d.incoming / max) * 100);
          const hRes = Math.round((d.resolved / max) * 100);
          return (
            <div
              key={d.label}
              className="flex h-full flex-col items-center justify-end gap-1"
            >
              <div className="flex w-full items-end justify-center gap-1 h-28">
                <div
                  title={`${d.label}: ${d.incoming} masuk`}
                  className={`w-3 sm:w-4 rounded-t transition-all ${
                    d.incoming === 0
                      ? "bg-transparent"
                      : "bg-primary/85 hover:bg-primary"
                  }`}
                  style={{ height: d.incoming === 0 ? "0%" : `${Math.max(hIn, 6)}%` }}
                />
                <div
                  title={`${d.label}: ${d.resolved} selesai`}
                  className={`w-3 sm:w-4 rounded-t transition-all ${
                    d.resolved === 0
                      ? "bg-transparent"
                      : "bg-info/90 hover:bg-info"
                  }`}
                  style={{ height: d.resolved === 0 ? "0%" : `${Math.max(hRes, 6)}%` }}
                />
              </div>
              <span className="text-[11px] font-medium text-muted-foreground">
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}