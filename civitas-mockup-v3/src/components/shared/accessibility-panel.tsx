"use client";

import { useEffect, useState } from "react";
import { Accessibility, Contrast, Type, Volume2, VolumeX, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type Scale = "normal" | "lg" | "xl";

const SCALES: { value: Scale; label: string; preview: string }[] = [
  { value: "normal", label: "Normal", preview: "16px" },
  { value: "lg", label: "Besar", preview: "19px" },
  { value: "xl", label: "Sangat besar", preview: "22px" },
];

const KEY = "civitas-a11y";

/** Floating control for text size, high contrast and read-aloud. Applied via <html> data attributes. */
function readPrefs(): { scale: Scale; contrast: boolean } {
  const fallback = { scale: "normal" as Scale, contrast: false };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw);
    return {
      scale: (["normal", "lg", "xl"] as Scale[]).includes(saved.scale) ? saved.scale : "normal",
      contrast: Boolean(saved.contrast),
    };
  } catch {
    return fallback;
  }
}

export function AccessibilityPanel() {
  const [open, setOpen] = useState(false);
  // Panel content is hidden until opened, so reading saved prefs on init is hydration-safe.
  const [prefs] = useState(readPrefs);
  const [scale, setScale] = useState<Scale>(prefs.scale);
  const [contrast, setContrast] = useState(prefs.contrast);
  const [speaking, setSpeaking] = useState(false);

  // Apply preferences to the document and persist them.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.textScale = scale;
    if (contrast) root.dataset.contrast = "high";
    else delete root.dataset.contrast;
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ scale, contrast }));
    } catch {
      // ignore
    }
  }, [scale, contrast]);

  // Stop any speech when leaving the page.
  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  const toggleReadAloud = () => {
    if (!("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const text = (document.querySelector("main")?.textContent ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 4000);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "id-ID";
    utterance.rate = 0.9;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  };

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label="Atur tampilan"
          className="fixed bottom-24 right-4 z-[60] w-[min(92vw,380px)] space-y-5 rounded-3xl border bg-white p-6 shadow-2xl sm:right-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-primary-deep">Atur Tampilan</h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup"
              className="cursor-pointer rounded-full p-2 hover:bg-muted"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="space-y-2">
            <p className="flex items-center gap-2 text-base font-semibold text-foreground">
              <Type className="h-5 w-5" /> Ukuran huruf
            </p>
            <div className="grid grid-cols-3 gap-2">
              {SCALES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  aria-pressed={scale === s.value}
                  onClick={() => setScale(s.value)}
                  className={cn(
                    "min-h-16 cursor-pointer rounded-2xl border-2 px-2 py-2 font-semibold transition-colors",
                    scale === s.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-white text-foreground hover:bg-muted",
                  )}
                >
                  <span className="block leading-none" style={{ fontSize: s.preview }}>
                    Aa
                  </span>
                  <span className="mt-1 block text-xs font-medium">{s.label}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            aria-pressed={contrast}
            onClick={() => setContrast((v) => !v)}
            className={cn(
              "flex min-h-14 w-full cursor-pointer items-center justify-between rounded-2xl border-2 px-4 text-base font-semibold transition-colors",
              contrast
                ? "border-primary bg-primary/10 text-primary-deep"
                : "border-border bg-white text-foreground hover:bg-muted",
            )}
          >
            <span className="flex items-center gap-2">
              <Contrast className="h-5 w-5" /> Kontras tinggi
            </span>
            <span>{contrast ? "Aktif" : "Nonaktif"}</span>
          </button>

          <button
            type="button"
            onClick={toggleReadAloud}
            className="flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-accent px-4 text-base font-semibold text-accent-foreground hover:bg-accent/90"
          >
            {speaking ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            {speaking ? "Hentikan bacaan" : "Bacakan isi halaman"}
          </button>

          <p className="text-sm text-muted-foreground">
            Pengaturan ini disimpan di perangkat Anda.
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="fixed bottom-5 right-4 z-[60] flex min-h-14 cursor-pointer items-center gap-2 rounded-full bg-primary px-5 py-3 text-base font-semibold text-primary-foreground shadow-xl transition-colors hover:bg-primary/90 sm:right-6"
      >
        <Accessibility className="h-6 w-6" />
        Atur Tampilan
      </button>
    </>
  );
}
