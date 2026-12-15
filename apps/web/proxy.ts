import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE = "agentguard_session";
const REFRESH_MARGIN_MS = 2 * 60 * 1000;
const PROTECTED_PREFIXES = [
  "/",
  "/datasets",
  "/evaluations",
  "/projects",
  "/releases",
  "/settings",
  "/traces"
];
const PUBLIC_PREFIXES = ["/auth", "/docs", "/guide", "/tutorial"];

interface StoredSession {
  refreshToken?: string;
  expiresAt?: string;
  refreshExpiresAt?: string;
}

function apiUrl(): string {
  const value =
    process.env.AGENTGUARD_API_URL ??
    (process.env.VERCEL ? "https://agentguard-api-7evp.onrender.com" : "http://localhost:8000");
  return /^https?:\/\//.test(value) ? value : `http://${value}`;
}

function readSession(request: NextRequest): StoredSession | null {
  const raw = request.cookies.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

function isPrefetch(request: NextRequest): boolean {
  return (
    request.headers.get("next-router-prefetch") === "1" ||
    request.headers.get("purpose") === "prefetch"
  );
}

/**
 * Access tokens are short-lived (60 minutes by default) while the refresh token
 * lasts a week. Renew the access token here, before any page renders, so people
 * are not sent to "Sign in again" every hour.
 */
async function refreshedSessionCookie(session: StoredSession): Promise<string | null> {
  if (!session.refreshToken || !session.expiresAt) return null;
  const expiresAt = Date.parse(session.expiresAt);
  if (Number.isNaN(expiresAt) || expiresAt - Date.now() > REFRESH_MARGIN_MS) return null;
  if (session.refreshExpiresAt && Date.parse(session.refreshExpiresAt) <= Date.now()) return null;

  try {
    const response = await fetch(`${apiUrl()}/api/v1/security/auth/refresh`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refresh_token: session.refreshToken }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000)
    });
    if (!response.ok) return null;
    const result = await response.json();
    return JSON.stringify({
      accessToken: result.access_token,
      refreshToken: result.refresh_token,
      expiresAt: result.expires_at,
      refreshExpiresAt: result.refresh_expires_at,
      user: result.user,
      workspace: result.workspace
    });
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (isPublic) return NextResponse.next();

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (!isProtected) return NextResponse.next();

  const session = readSession(request);
  if (!session) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth";
    url.search = "";
    url.searchParams.set("mode", "login");
    url.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(url);
  }

  if (isPrefetch(request)) return NextResponse.next();

  const renewed = await refreshedSessionCookie(session);
  if (!renewed) return NextResponse.next();

  // Pass the renewed session to this render and store it in the browser.
  request.cookies.set(SESSION_COOKIE, renewed);
  const response = NextResponse.next({ request: { headers: request.headers } });
  const refreshExpiresAt = (JSON.parse(renewed) as StoredSession).refreshExpiresAt;
  response.cookies.set(SESSION_COOKIE, renewed, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: refreshExpiresAt ? new Date(refreshExpiresAt) : undefined
  });
  return response;
}

export const config = {
  matcher: [
    "/",
    "/datasets/:path*",
    "/evaluations/:path*",
    "/projects/:path*",
    "/releases/:path*",
    "/settings/:path*",
    "/traces/:path*"
  ]
};
