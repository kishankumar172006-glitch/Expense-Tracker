import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthenticatedUser } from "@/lib/auth-helpers";
import { parseDateToUtcNoon } from "@/lib/format";
import { serializeTransaction } from "@/lib/queries/transactions";
import { transactionSchema } from "@/lib/validations/transaction";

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

  const parsed = transactionSchema.safeParse(body);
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
    const existing = await prisma.transaction.findFirst({
      where: { id, userId: authResult.userId },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Transaction not found" },
        { status: 404 }
      );
    }

    const category = await prisma.category.findFirst({
      where: { id: data.categoryId, userId: authResult.userId },
      select: { id: true, type: true },
    });

    if (!category) {
      return NextResponse.json(
        { error: "Selected category was not found" },
        { status: 404 }
      );
    }

    if (category.type !== data.type) {
      return NextResponse.json(
        {
          error: `Selected category belongs to ${category.type}, not ${data.type}`,
        },
        { status: 400 }
      );
    }

    const updated = await prisma.transaction.update({
      where: { id: existing.id },
      data: {
        categoryId: data.categoryId,
        type: data.type,
        amount: Number(data.amount.toFixed(2)),
        date: parseDateToUtcNoon(data.date),
        paymentMode: data.paymentMode,
        notes: data.notes && data.notes.length > 0 ? data.notes : null,
        isRecurring: data.isRecurring,
        recurringInterval: data.isRecurring ? data.recurringInterval ?? "MONTHLY" : null,
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            type: true,
            color: true,
            icon: true,
          },
        },
      },
    });

    return NextResponse.json({
      transaction: serializeTransaction(updated),
    });
  } catch (error) {
    console.error("Update transaction error:", error);
    return NextResponse.json(
      { error: "Failed to update transaction" },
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
    const result = await prisma.transaction.deleteMany({
      where: { id, userId: authResult.userId },
    });

    if (result.count === 0) {
      return NextResponse.json(
        { error: "Transaction not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error("Delete transaction error:", error);
    return NextResponse.json(
      { error: "Failed to delete transaction" },
      { status: 500 }
    );
  }
}
