function parseOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return url.origin.toLowerCase();
  } catch {
    return null;
  }
}

export function getAllowedOrigins(
  request: Request,
  env: NodeJS.ProcessEnv = process.env,
): Set<string> {
  const allowed = new Set<string>();
  let requestProtocol = "https:";

  try {
    const reqUrl = new URL(request.url);
    requestProtocol = reqUrl.protocol;
    allowed.add(reqUrl.origin.toLowerCase());
  } catch {
    // ignore malformed request.url
  }

  const appOrigin = env.NEXT_PUBLIC_APP_URL
    ? parseOrigin(env.NEXT_PUBLIC_APP_URL)
    : null;
  if (appOrigin) {
    allowed.add(appOrigin);
  }

  const strictProdAllowlist = env.NODE_ENV === "production" && Boolean(appOrigin);
  if (!strictProdAllowlist) {
    const forwardedHost =
      env.VERCEL === "1"
        ? request.headers.get("x-forwarded-host")?.split(",")[0]?.trim()
        : null;
    const host = forwardedHost || request.headers.get("host")?.trim();
    if (host) {
      const hostOrigin = parseOrigin(`${requestProtocol}//${host}`);
      if (hostOrigin) allowed.add(hostOrigin);
    }
  }

  if (env.VERCEL === "1" && env.VERCEL_URL) {
    const vercelOrigin = parseOrigin(`https://${env.VERCEL_URL}`);
    if (vercelOrigin) allowed.add(vercelOrigin);
  }

  return allowed;
}

export function isSameOriginRequest(
  request: Request,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite !== undefined && secFetchSite !== "same-origin") {
    return false;
  }

  const allowedOrigins = getAllowedOrigins(request, env);
  if (allowedOrigins.size === 0) {
    return false;
  }

  const origin = request.headers.get("origin");
  if (origin !== null) {
    const parsedOrigin = parseOrigin(origin);
    return parsedOrigin !== null && allowedOrigins.has(parsedOrigin);
  }

  const referer = request.headers.get("referer");
  if (referer !== null) {
    const parsedReferer = parseOrigin(referer);
    return parsedReferer !== null && allowedOrigins.has(parsedReferer);
  }

  return false;
}
