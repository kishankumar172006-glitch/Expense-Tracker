import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuthenticatedUser } from "@/lib/auth-helpers";
import { getUserCategories } from "@/lib/queries/settings";
import { categorySchema } from "@/lib/validations/category";

export async function GET() {
  const authResult = await requireAuthenticatedUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  try {
    const categories = await getUserCategories(authResult.userId);
    return NextResponse.json({ categories });
  } catch (error) {
    console.error("List categories error:", error);
    return NextResponse.json(
      { error: "Failed to fetch categories" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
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

  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const created = await prisma.category.create({
      data: {
        userId: authResult.userId,
        name: parsed.data.name,
        type: parsed.data.type,
        color: parsed.data.color,
        icon: parsed.data.icon,
      },
      include: {
        _count: { select: { transactions: true } },
      },
    });

    return NextResponse.json(
      {
        category: {
          id: created.id,
          name: created.name,
          type: created.type,
          color: created.color,
          icon: created.icon,
          transactionCount: created._count.transactions,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "A category with this name and type already exists" },
        { status: 409 }
      );
    }
    console.error("Create category error:", error);
    return NextResponse.json(
      { error: "Failed to create category" },
      { status: 500 }
    );
  }
}
