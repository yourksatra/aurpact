export function isCrossSiteRequest(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site") return true;
  const source = request.headers.get("origin") ?? request.headers.get("referer");
  if (!source) return site === "same-site";
  try {
    // Next dev can report request.url as localhost when reached via a LAN IP;
    // prefer the forwarded/Host header so same-origin requests still match.
    const requestUrl = new URL(request.url);
    const host =
      request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
      request.headers.get("host") ||
      requestUrl.host;
    const proto =
      request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      requestUrl.protocol.replace(/:$/, "");
    return new URL(source).origin !== new URL(`${proto}://${host}`).origin;
  } catch {
    return true;
  }
}
