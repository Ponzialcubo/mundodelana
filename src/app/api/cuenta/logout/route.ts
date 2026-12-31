import { NextResponse } from "next/server";
import { clearAdminSession, clearCustomerSession } from "@/lib/session";

export async function POST() {
  // Same person, same device: leaving the account leaves the panel too.
  await Promise.all([clearCustomerSession(), clearAdminSession()]);
  return NextResponse.json({ ok: true });
}
