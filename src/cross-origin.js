// Access cookies travel with cross-site requests, so writes must prove they come from this origin.
// Callers without either header (the nightly import script) are not browsers and pass.
export function crossOriginWrite(request, url) {
  if (!url.pathname.startsWith("/api/") || ["GET", "HEAD", "OPTIONS"].includes(request.method)) return false;
  const site = request.headers.get("sec-fetch-site");
  if (site) return site !== "same-origin" && site !== "none";
  const origin = request.headers.get("origin");
  return Boolean(origin) && origin !== url.origin;
}
