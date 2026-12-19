export function isLocalSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    const requestUrl = new URL(request.url);
    const originUrl = new URL(origin);
    const requestHost = request.headers.get("host");
    if (!requestHost) return false;
    const hostUrl = new URL(`${requestUrl.protocol}//${requestHost}`);
    const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
    return (
      localHosts.has(hostUrl.hostname) &&
      originUrl.origin === hostUrl.origin
    );
  } catch {
    return false;
  }
}
