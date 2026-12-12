"use client";

import { useEffect, useState } from "react";

export function useNowMs(
  initialMs: number,
  intervalMs = 30_000,
  enabled = true,
): number {
  const [nowMs, setNowMs] = useState(initialMs);

  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, enabled]);

  return nowMs;
}
