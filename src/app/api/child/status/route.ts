import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  assertDevBypassSafe,
  CHILD_UNLOCKED_COOKIE,
  hashDeviceToken,
  requirePairedChild,
} from "@/admin/auth";

export async function GET() {
  if (assertDevBypassSafe()) {
    return NextResponse.json({ paired: true, unlocked: true, dev_bypass: true });
  }

  try {
    const { deviceId } = await requirePairedChild();
    const cookieStore = await cookies();
    const unlockedToken = cookieStore.get(CHILD_UNLOCKED_COOKIE)?.value;
    const unlocked = unlockedToken === hashDeviceToken(deviceId);
    return NextResponse.json({ paired: true, unlocked });
  } catch {
    return NextResponse.json({ paired: false, unlocked: false });
  }
}
