function getRequestHost(request: Request): string | null {
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  if (host) {
    return host.toLowerCase();
  }

  try {
    return new URL(request.url).host.toLowerCase();
  } catch {
    return null;
  }
}

function parseHeaderHost(value: string): string | null {
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

export function isSameOriginRequest(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    return false;
  }

  const requestHost = getRequestHost(request);
  if (!requestHost) {
    return false;
  }

  const origin = request.headers.get("origin");
  if (origin !== null) {
    const originHost = parseHeaderHost(origin);
    return originHost !== null && originHost === requestHost;
  }

  const referer = request.headers.get("referer");
  if (referer !== null) {
    const refererHost = parseHeaderHost(referer);
    return refererHost !== null && refererHost === requestHost;
  }

  return true;
}
