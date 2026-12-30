import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthenticatedUser } from "@/lib/auth-helpers";
import { stringifyCsv } from "@/lib/csv";
import { toDateInputValue } from "@/lib/format";
import { buildTransactionWhere } from "@/lib/queries/transactions";
import { transactionQuerySchema } from "@/lib/validations/transaction";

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
        error: "Invalid export filter parameters",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const where = buildTransactionWhere(authResult.userId, parsed.data);
    const { sortBy, sortOrder } = parsed.data;

    const rows = await prisma.transaction.findMany({
      where,
      include: {
        category: { select: { name: true } },
      },
      orderBy: [
        { [sortBy]: sortOrder },
        ...(sortBy !== "createdAt" ? [{ createdAt: "desc" as const }] : []),
      ],
      take: 10000,
    });

    const csv = stringifyCsv(
      [
        "Date",
        "Type",
        "Category",
        "Amount",
        "Payment Mode",
        "Notes",
        "Recurring",
        "Interval",
      ],
      rows.map((tx) => [
        toDateInputValue(tx.date),
        tx.type,
        tx.category.name,
        Number(tx.amount).toFixed(2),
        tx.paymentMode,
        tx.notes ?? "",
        tx.isRecurring ? "Yes" : "No",
        tx.recurringInterval ?? "",
      ])
    );

    const filenameDate = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="transactions-${filenameDate}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Export transactions error:", error);
    return NextResponse.json(
      { error: "Failed to export transactions" },
      { status: 500 }
    );
  }
}
