import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthenticatedUser } from "@/lib/auth-helpers";
import { parseDateToUtcNoon } from "@/lib/format";
import { bulkImportTransactionSchema } from "@/lib/validations/transaction";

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

  const parsed = bulkImportTransactionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid CSV import payload",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const userCategories = await prisma.category.findMany({
      where: { userId: authResult.userId },
      select: { id: true, type: true, name: true },
    });

    const categoryMap = new Map(userCategories.map((c) => [c.id, c]));

    for (let i = 0; i < parsed.data.rows.length; i++) {
      const row = parsed.data.rows[i];
      const category = categoryMap.get(row.categoryId);
      if (!category) {
        return NextResponse.json(
          { error: `Row ${i + 1}: Selected category was not found` },
          { status: 400 }
        );
      }
      if (category.type !== row.type) {
        return NextResponse.json(
          {
            error: `Row ${i + 1}: Category "${category.name}" is ${category.type}, cannot assign to ${row.type}`,
          },
          { status: 400 }
        );
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      return tx.transaction.createMany({
        data: parsed.data.rows.map((row) => ({
          userId: authResult.userId,
          categoryId: row.categoryId,
          type: row.type,
          amount: Number(row.amount.toFixed(2)),
          date: parseDateToUtcNoon(row.date),
          paymentMode: row.paymentMode,
          notes: row.notes && row.notes.length > 0 ? row.notes : null,
          isRecurring: row.isRecurring,
          recurringInterval: row.isRecurring
            ? row.recurringInterval ?? "MONTHLY"
            : null,
        })),
      });
    });

    return NextResponse.json(
      { importedCount: result.count },
      { status: 201 }
    );
  } catch (error) {
    console.error("Bulk import error:", error);
    return NextResponse.json(
      { error: "Failed to import transactions" },
      { status: 500 }
    );
  }
}
