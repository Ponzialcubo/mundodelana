"use server";

import { signIn } from "@/lib/auth";
import { safeBack } from "@/lib/safe-back";

export async function googleSignIn(back: string) {
  await signIn("google", { redirectTo: safeBack(back) });
}
