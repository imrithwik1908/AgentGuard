import { NextResponse } from "next/server";

import { randomBytes } from "node:crypto";

import { ApiRequestError, registerAccount, wakeApi } from "@/lib/api";
import { authErrorPath, formValue, messageFromError, sessionFromTokenPair, slugify } from "@/lib/auth-form";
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
  const workspaceName = formValue(formData, "workspace_name");
  const workspaceSlug = slugify(formValue(formData, "workspace_slug") || workspaceName);
  const email = formValue(formData, "email");
  const name = formValue(formData, "name");
  const password = formValue(formData, "password");
  const keep = { email, name, workspace_name: workspaceName, workspace_slug: formValue(formData, "workspace_slug") };

  if (!workspaceName || !workspaceSlug || !email || !name || !password) {
    return authRedirect(request, authErrorPath("register", "Fill in every field to create your workspace.", keep));
  }
  if (password.length < 8) {
    return authRedirect(request, authErrorPath("register", "Use a password with at least 8 characters.", keep));
  }

  const chosenSlug = Boolean(formValue(formData, "workspace_slug"));
  const attempt = (slug: string) =>
    registerAccount({ workspace_name: workspaceName, workspace_slug: slug, email, name, password });

  try {
    let result;
    try {
      result = await attempt(workspaceSlug);
    } catch (error) {
      // Someone else already uses this workspace name. If the person didn't pick the
      // short name themselves, quietly make it unique instead of failing.
      if (error instanceof ApiRequestError && error.status === 409 && !chosenSlug) {
        result = await attempt(`${workspaceSlug.slice(0, 52)}-${randomBytes(3).toString("hex")}`);
      } else {
        throw error;
      }
    }
    await setSession(sessionFromTokenPair(result));
  } catch (error) {
    const message =
      error instanceof ApiRequestError && error.status === 409
        ? chosenSlug
          ? "That workspace short name is taken. Choose another, or leave it empty to create one automatically."
          : "Something with these details already exists. If you already have an account, sign in instead."
        : messageFromError(error, "Your workspace couldn’t be created. Try again in a moment.");
    return authRedirect(request, authErrorPath("register", message, keep));
  }

  return authRedirect(request, "/?welcome=new");
}

// Waking the free hosted API can take most of a minute.
export const maxDuration = 60;
