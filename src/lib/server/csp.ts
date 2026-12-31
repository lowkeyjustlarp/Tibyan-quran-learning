/** Content-Security-Policy for HTML pages. Scripts run only with this request's nonce. */
export function buildCsp(nonce: string, { dev = false, authDomain = "" }: { dev?: boolean; authDomain?: string } = {}): string {
  // The auth domain is configuration; ignore anything that is not a plain hostname.
  const authFrame = /^[a-z0-9.-]+$/i.test(authDomain) ? ` https://${authDomain}` : "";
  return [
    "default-src 'self'",
    // 'strict-dynamic' lets our own scripts load Next chunks and Google's sign-in helper. React needs eval in development only.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // Components use style attributes, which cannot carry a nonce.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "media-src 'self' blob: https://cdn.islamic.network",
    `connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://apis.google.com https://cdn.islamic.network${dev ? " ws:" : ""}`,
    `frame-src 'self'${authFrame}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
}
