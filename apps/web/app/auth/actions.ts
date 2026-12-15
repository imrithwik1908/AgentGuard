"use server";

import { redirect } from "next/navigation";

import { logoutAccount } from "@/lib/api";
import { clearSession } from "@/lib/session";

export async function logoutAction() {
  try {
    await logoutAccount();
  } catch {
    // Local session cleanup still wins if the API is unavailable.
  }
  await clearSession();
  redirect("/auth?mode=login&signed_out=1");
}
