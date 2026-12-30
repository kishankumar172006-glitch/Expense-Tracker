import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuthenticatedUser } from "@/lib/auth-helpers";
import { categorySchema } from "@/lib/validations/category";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuthenticatedUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await context.params;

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
    const existing = await prisma.category.findFirst({
      where: { id, userId: authResult.userId },
      include: {
        _count: { select: { transactions: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Category not found" },
        { status: 404 }
      );
    }

    if (
      existing.type !== parsed.data.type &&
      existing._count.transactions > 0
    ) {
      return NextResponse.json(
        {
          error:
            "Cannot change category type while transactions are linked to it",
        },
        { status: 400 }
      );
    }

    const updated = await prisma.category.update({
      where: { id: existing.id },
      data: {
        name: parsed.data.name,
        type: parsed.data.type,
        color: parsed.data.color,
        icon: parsed.data.icon,
      },
      include: {
        _count: { select: { transactions: true } },
      },
    });

    return NextResponse.json({
      category: {
        id: updated.id,
        name: updated.name,
        type: updated.type,
        color: updated.color,
        icon: updated.icon,
        transactionCount: updated._count.transactions,
      },
    });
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
    console.error("Update category error:", error);
    return NextResponse.json(
      { error: "Failed to update category" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuthenticatedUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await context.params;

  try {
    const result = await prisma.category.deleteMany({
      where: { id, userId: authResult.userId },
    });

    if (result.count === 0) {
      return NextResponse.json(
        { error: "Category not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error("Delete category error:", error);
    return NextResponse.json(
      { error: "Failed to delete category" },
      { status: 500 }
    );
  }
}
