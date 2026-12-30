import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth-helpers";
import { getDashboardStats } from "@/lib/queries/dashboard";

export async function GET(req: Request) {
  const authResult = await requireAuthenticatedUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  const { searchParams } = new URL(req.url);
  const month = searchParams.get("month");

  try {
    const stats = await getDashboardStats(authResult.userId, month);
    return NextResponse.json(stats);
  } catch (error) {
    console.error("Dashboard stats error:", error);
    return NextResponse.json(
      { error: "Failed to load dashboard statistics" },
      { status: 500 }
    );
  }
}
