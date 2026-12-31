import { NextResponse, type NextRequest } from "next/server";
import { buildCsp } from "@/lib/server/csp";

/** Gives every HTML page a fresh script nonce and a matching Content-Security-Policy. */
export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce, { dev: process.env.NODE_ENV === "development", authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN });
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  // Next.js reads the nonce from this request header and adds it to its own scripts.
  headers.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
}

export const config = {
  matcher: [
    {
      // Pages only: skip API routes, build assets and files with an extension.
      source: "/((?!api/|_next/|.*\\.[a-z0-9]+$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
