import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthenticatedUser } from "@/lib/auth-helpers";
import { getUserSettings } from "@/lib/queries/settings";
import { settingsSchema } from "@/lib/validations/settings";

export async function GET() {
  const authResult = await requireAuthenticatedUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  try {
    const settings = await getUserSettings(authResult.userId);
    if (!settings) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Get settings error:", error);
    return NextResponse.json(
      { error: "Failed to load settings" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const authResult = await requireAuthenticatedUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body" },
      { status: 400 }
    );
  }

  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;

  try {
    const updated = await prisma.user.update({
      where: { id: authResult.userId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.defaultCurrency !== undefined
          ? { defaultCurrency: data.defaultCurrency }
          : {}),
        ...(data.monthlyBudget !== undefined
          ? {
              monthlyBudget:
                data.monthlyBudget === null
                  ? null
                  : Number(data.monthlyBudget.toFixed(2)),
            }
          : {}),
        ...(data.themePreference !== undefined
          ? { themePreference: data.themePreference }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        defaultCurrency: true,
        monthlyBudget: true,
        themePreference: true,
      },
    });

    return NextResponse.json({
      settings: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        defaultCurrency: updated.defaultCurrency,
        monthlyBudget: updated.monthlyBudget
          ? Number(updated.monthlyBudget)
          : null,
        themePreference: updated.themePreference,
      },
    });
  } catch (error) {
    console.error("Update settings error:", error);
    return NextResponse.json(
      { error: "Failed to update settings" },
      { status: 500 }
    );
  }
}
