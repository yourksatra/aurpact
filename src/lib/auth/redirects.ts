export const defaultPostAuthPath = () => "/dash";
export const defaultWorkspaceSlug = () => process.env.DEFAULT_WORKSPACE_SLUG || "aurenco-core";

export function safeRedirectUrl(next: string | null | undefined, origin = "http://localhost") {
  if (!next || /[\\\u0000-\u001f]/.test(next) || next.startsWith("//")) return defaultPostAuthPath();
  try {
    const url = new URL(next, origin);
    if (url.origin === new URL(origin).origin && !url.pathname.startsWith("//") && !url.username && !url.password) {
      return url.pathname + url.search + url.hash;
    }
  } catch { /* Invalid return URL. */ }
  return defaultPostAuthPath();
}
