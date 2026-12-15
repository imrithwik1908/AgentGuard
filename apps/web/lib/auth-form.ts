import { ApiRequestError } from "./api";
import type { AuthTokenPair } from "./types";

export function formValue(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

export function messageFromError(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) {
    const details = error.details as Record<string, unknown> | null;

    if (typeof details?.message === "string") return details.message;

    if (Array.isArray(details?.detail)) {
      const first = details.detail[0] as { msg?: unknown; loc?: unknown[] } | undefined;
      if (typeof first?.msg === "string") {
        const field = Array.isArray(first.loc) ? first.loc.at(-1) : null;
        return typeof field === "string" ? `${field}: ${first.msg}` : first.msg;
      }
    }

    if (typeof details?.detail === "string") return details.detail;
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export function sessionFromTokenPair(result: AuthTokenPair) {
  return {
    accessToken: result.access_token,
    refreshToken: result.refresh_token,
    expiresAt: result.expires_at,
    refreshExpiresAt: result.refresh_expires_at,
    user: result.user,
    workspace: result.workspace
  };
}

/** Only allow same-site paths so a crafted link cannot bounce people to another site. */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/auth")) {
    return "/";
  }
  return value;
}

/** Turn a workspace name into the URL-safe identifier the API expects. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Build the /auth URL for a failed attempt, keeping what the person typed (never the password). */
export function authErrorPath(
  mode: "login" | "register",
  message: string,
  keep: Record<string, string>
): string {
  const params = new URLSearchParams({ mode, error: message });
  for (const [key, value] of Object.entries(keep)) {
    if (value) params.set(key, value);
  }
  return `/auth?${params.toString()}`;
}
