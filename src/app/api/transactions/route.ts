import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthenticatedUser } from "@/lib/auth-helpers";
import { parseDateToUtcNoon } from "@/lib/format";
import {
  queryUserTransactions,
  serializeTransaction,
} from "@/lib/queries/transactions";
import {
  transactionQuerySchema,
  transactionSchema,
} from "@/lib/validations/transaction";

export async function GET(req: Request) {
  const authResult = await requireAuthenticatedUser();
  if (authResult.errorResponse) return authResult.errorResponse;

  const { searchParams } = new URL(req.url);
  const rawParams = Object.fromEntries(
    Array.from(searchParams.entries()).filter(([, v]) => v !== "")
  );

  const parsed = transactionQuerySchema.safeParse(rawParams);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid query parameters",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const result = await queryUserTransactions(authResult.userId, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    console.error("List transactions error:", error);
    return NextResponse.json(
      { error: "Failed to fetch transactions" },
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

    const created = await prisma.transaction.create({
      data: {
        userId: authResult.userId,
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

    return NextResponse.json(
      { transaction: serializeTransaction(created) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create transaction error:", error);
    return NextResponse.json(
      { error: "Failed to create transaction" },
      { status: 500 }
    );
  }
}
