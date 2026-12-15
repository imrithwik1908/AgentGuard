import { NextResponse } from "next/server";

import { registerAccount } from "@/lib/api";
import { authErrorPath, formValue, messageFromError, sessionFromTokenPair, slugify } from "@/lib/auth-form";
import { setSession } from "@/lib/session";

function authRedirect(request: Request, path: string) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const protocol = request.headers.get("x-forwarded-proto") ?? "https";
  const origin = host ? `${protocol}://${host}` : request.url;
  return NextResponse.redirect(new URL(path, origin), 303);
}

export async function POST(request: Request) {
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

  try {
    const result = await registerAccount({
      workspace_name: workspaceName,
      workspace_slug: workspaceSlug,
      email,
      name,
      password
    });
    await setSession(sessionFromTokenPair(result));
  } catch (error) {
    return authRedirect(
      request,
      authErrorPath("register", messageFromError(error, "Workspace could not be created"), keep)
    );
  }

  return authRedirect(request, "/");
}
