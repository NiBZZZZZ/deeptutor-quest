import { NextResponse } from "next/server";
import { CHILD_UNLOCKED_COOKIE } from "@/admin/auth";

export async function POST() {
  const response = NextResponse.json({ locked: true });
  response.cookies.set(CHILD_UNLOCKED_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
