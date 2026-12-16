import "server-only";

export function isRecaptchaConfigured(): boolean {
  return Boolean(process.env.RECAPTCHA_SECRET_KEY?.trim());
}

export function getRecaptchaSiteKey(): string {
  return process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim() ?? "";
}

export async function verifyRecaptchaToken(
  token: string | null | undefined,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const secret = process.env.RECAPTCHA_SECRET_KEY?.trim();
  if (!secret) {
    return { ok: true };
  }

  const cleanToken = typeof token === "string" ? token.trim() : "";
  if (!cleanToken) {
    return {
      ok: false,
      error: "Harap selesaikan verifikasi reCAPTCHA terlebih dahulu.",
    };
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: cleanToken,
    });
    const response = await fetch(
      "https://www.google.com/recaptcha/api/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        signal: AbortSignal.timeout(6000),
      },
    );

    if (!response.ok) {
      return {
        ok: false,
        error: "Gagal memverifikasi reCAPTCHA. Silakan coba lagi.",
      };
    }

    const data = (await response.json()) as { success?: boolean };
    if (!data.success) {
      return {
        ok: false,
        error: "Verifikasi reCAPTCHA tidak valid atau kedaluwarsa. Coba lagi.",
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Layanan verifikasi reCAPTCHA sedang tidak dapat dihubungi.",
    };
  }
}
