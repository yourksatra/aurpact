export function isCrossSiteRequest(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site") return true;
  const source = request.headers.get("origin") ?? request.headers.get("referer");
  if (!source) return site === "same-site";
  try {
    return new URL(source).origin !== new URL(request.url).origin;
  } catch {
    return true;
  }
}
