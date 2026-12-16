"use client";

import { useEffect, useRef } from "react";

interface GrecaptchaApi {
  ready: (cb: () => void) => void;
  render: (
    container: HTMLElement,
    params: {
      sitekey: string;
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    },
  ) => number;
  reset: (widgetId?: number) => void;
}

declare global {
  interface Window {
    grecaptcha?: GrecaptchaApi;
  }
}

interface RecaptchaWidgetProps {
  siteKey: string;
  onVerify: (token: string) => void;
  onExpire?: () => void;
  resetKey?: number;
}

const SCRIPT_ID = "civitas-recaptcha-script";

export function RecaptchaWidget({
  siteKey,
  onVerify,
  onExpire,
  resetKey = 0,
}: RecaptchaWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<number | null>(null);
  const onVerifyRef = useRef(onVerify);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onVerifyRef.current = onVerify;
    onExpireRef.current = onExpire;
  }, [onVerify, onExpire]);

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !containerRef.current || !window.grecaptcha?.ready) {
        return;
      }
      window.grecaptcha.ready(() => {
        if (
          cancelled ||
          !containerRef.current ||
          widgetIdRef.current !== null ||
          !window.grecaptcha?.render
        ) {
          return;
        }
        widgetIdRef.current = window.grecaptcha.render(containerRef.current, {
          sitekey: siteKey,
          callback: (token: string) => onVerifyRef.current(token),
          "expired-callback": () => {
            onVerifyRef.current("");
            onExpireRef.current?.();
          },
          "error-callback": () => {
            onVerifyRef.current("");
            onExpireRef.current?.();
          },
        });
      });
    };

    if (window.grecaptcha?.render) {
      renderWidget();
      return () => {
        cancelled = true;
      };
    }

    let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = "https://www.google.com/recaptcha/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    script.addEventListener("load", renderWidget);
    const poll = window.setInterval(() => {
      if (window.grecaptcha?.render) {
        window.clearInterval(poll);
        renderWidget();
      }
    }, 200);

    return () => {
      cancelled = true;
      script?.removeEventListener("load", renderWidget);
      window.clearInterval(poll);
    };
  }, [siteKey]);

  useEffect(() => {
    if (resetKey > 0 && widgetIdRef.current !== null && window.grecaptcha?.reset) {
      window.grecaptcha.reset(widgetIdRef.current);
    }
  }, [resetKey]);

  if (!siteKey) return null;

  return <div ref={containerRef} className="min-h-[78px]" />;
}
