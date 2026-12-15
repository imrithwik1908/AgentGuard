import { randomBytes } from "node:crypto";

import { NextResponse } from "next/server";

import { registerAccount, seedDemoWithToken, wakeApi } from "@/lib/api";
import { authErrorPath, messageFromError, sessionFromTokenPair } from "@/lib/auth-form";
import { setSession } from "@/lib/session";

function redirectTo(request: Request, path: string) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const protocol = request.headers.get("x-forwarded-proto") ?? "https";
  const origin = host ? `${protocol}://${host}` : request.url;
  return NextResponse.redirect(new URL(path, origin), 303);
}

/**
 * One-click demo: creates a private, throwaway workspace with a random identity,
 * loads the example data into it, and signs the visitor in. Nobody has to invent
 * or share a password, and demo visitors never see each other's data.
 */
export async function POST(request: Request) {
  await wakeApi();
  const id = randomBytes(5).toString("hex");
  try {
    const tokens = await registerAccount({
      workspace_name: "Demo workspace",
      workspace_slug: `demo-${id}`,
      email: `demo-${id}@example.com`,
      name: "Demo visitor",
      password: randomBytes(24).toString("base64url")
    });
    await setSession(sessionFromTokenPair(tokens));
    try {
      await seedDemoWithToken(tokens.access_token);
    } catch {
      // The workspace still works without example data; Overview offers to load it.
      return redirectTo(request, "/?welcome=demo&demo_error=Example%20data%20could%20not%20be%20loaded.%20Try%20Load%20example%20workspace.");
    }
  } catch (error) {
    return redirectTo(request, authErrorPath("register", messageFromError(error, "The demo couldn’t start. Try again in a moment."), {}));
  }
  return redirectTo(request, "/?welcome=demo");
}

// Waking the free hosted API can take most of a minute.
export const maxDuration = 60;
