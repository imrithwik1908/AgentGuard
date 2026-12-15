import { NextResponse } from "next/server";

import { authErrorPath, formValue, messageFromError, safeNextPath, sessionFromTokenPair } from "@/lib/auth-form";
import { ApiRequestError, loginAccount, wakeApi } from "@/lib/api";
import { setSession } from "@/lib/session";

function authRedirect(request: Request, path: string) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const protocol = request.headers.get("x-forwarded-proto") ?? "https";
  const origin = host ? `${protocol}://${host}` : request.url;
  return NextResponse.redirect(new URL(path, origin), 303);
}

export async function POST(request: Request) {
  await wakeApi();
  const formData = await request.formData();
  const email = formValue(formData, "email");
  const password = formValue(formData, "password");
  const workspaceSlug = formValue(formData, "workspace_slug");
  const next = safeNextPath(formValue(formData, "next"));
  const keep = { email, workspace_slug: workspaceSlug, next: next === "/" ? "" : next };

  if (!email || !password) {
    return authRedirect(request, authErrorPath("login", "Enter your email and password.", keep));
  }

  try {
    const result = await loginAccount({
      email,
      password,
      workspace_slug: workspaceSlug || undefined
    });
    await setSession(sessionFromTokenPair(result));
  } catch (error) {
    return authRedirect(
      request,
      authErrorPath(
        "login",
        error instanceof ApiRequestError && error.status === 401
          ? "That email and password don’t match an account."
          : messageFromError(error, "Sign in failed. Check your email and password."),
        keep
      )
    );
  }

  return authRedirect(request, next);
}

// Waking the free hosted API can take most of a minute.
export const maxDuration = 60;
