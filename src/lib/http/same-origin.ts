export const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
export const PAYMONGO_WEBHOOK_PATH = "/api/billing/paymongo/webhook";

function parseHttpOrigin(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

function getAllowedOrigins(request: Request): Set<string> {
  const allowed = new Set<string>();

  const requestOrigin = parseHttpOrigin(request.url);
  if (requestOrigin) allowed.add(requestOrigin);

  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host")?.trim();
  if (host) {
    const forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim();
    const urlProto = requestOrigin
      ? new URL(requestOrigin).protocol.replace(":", "")
      : "https";
    const proto = forwardedProto || urlProto;
    const derived = parseHttpOrigin(`${proto}://${host}`);
    if (derived) allowed.add(derived);
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl) {
    const parsedSite = parseHttpOrigin(siteUrl);
    if (parsedSite) allowed.add(parsedSite);
  }

  return allowed;
}

/**
 * True when a request's Origin, Sec-Fetch-Site or Referer names another site.
 * Checks Origin first; falls back to Sec-Fetch-Site (and Referer if present).
 */
export function isCrossSiteRequest(request: Request): boolean {
  const allowedOrigins = getAllowedOrigins(request);

  const originHeader = request.headers.get("origin");
  if (originHeader !== null) {
    const parsed = parseHttpOrigin(originHeader);
    return !parsed || !allowedOrigins.has(parsed);
  }

  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite) {
    return secFetchSite !== "same-origin" && secFetchSite !== "none";
  }

  const refererHeader = request.headers.get("referer");
  if (refererHeader) {
    const parsedReferer = parseHttpOrigin(refererHeader);
    return !parsedReferer || !allowedOrigins.has(parsedReferer);
  }

  return false;
}
