import { Prisma, type PaymentMode, type RecurringInterval, type TransactionType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { TransactionQueryInput } from "@/lib/validations/transaction";

export interface SerializedCategory {
  id: string;
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
}

export interface SerializedTransaction {
  id: string;
  categoryId: string;
  type: TransactionType;
  amount: number;
  date: string;
  paymentMode: PaymentMode;
  notes: string | null;
  isRecurring: boolean;
  recurringInterval: RecurringInterval | null;
  createdAt: string;
  updatedAt: string;
  category: SerializedCategory;
}

export interface PaginatedTransactions {
  items: SerializedTransaction[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

function parseRangeStart(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (match) {
    return new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00.000Z`);
  }
  return new Date(dateStr);
}

function parseRangeEnd(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (match) {
    return new Date(`${match[1]}-${match[2]}-${match[3]}T23:59:59.999Z`);
  }
  return new Date(dateStr);
}

export function buildTransactionWhere(
  userId: string,
  filters: Partial<TransactionQueryInput>
): Prisma.TransactionWhereInput {
  const where: Prisma.TransactionWhereInput = { userId };

  if (filters.type) {
    where.type = filters.type;
  }

  if (filters.categoryId) {
    where.categoryId = filters.categoryId;
  }

  if (filters.paymentMode) {
    where.paymentMode = filters.paymentMode;
  }

  if (filters.startDate || filters.endDate) {
    where.date = {
      ...(filters.startDate ? { gte: parseRangeStart(filters.startDate) } : {}),
      ...(filters.endDate ? { lte: parseRangeEnd(filters.endDate) } : {}),
    };
  }

  if (filters.search && filters.search.trim().length > 0) {
    const q = filters.search.trim();
    where.OR = [
      { notes: { contains: q, mode: "insensitive" } },
      { category: { name: { contains: q, mode: "insensitive" } } },
    ];
  }

  return where;
}

export function serializeTransaction(tx: {
  id: string;
  categoryId: string;
  type: TransactionType;
  amount: Prisma.Decimal;
  date: Date;
  paymentMode: PaymentMode;
  notes: string | null;
  isRecurring: boolean;
  recurringInterval: RecurringInterval | null;
  createdAt: Date;
  updatedAt: Date;
  category: SerializedCategory;
}): SerializedTransaction {
  return {
    id: tx.id,
    categoryId: tx.categoryId,
    type: tx.type,
    amount: Number(tx.amount),
    date: tx.date.toISOString(),
    paymentMode: tx.paymentMode,
    notes: tx.notes,
    isRecurring: tx.isRecurring,
    recurringInterval: tx.recurringInterval,
    createdAt: tx.createdAt.toISOString(),
    updatedAt: tx.updatedAt.toISOString(),
    category: tx.category,
  };
}

export async function queryUserTransactions(
  userId: string,
  query: TransactionQueryInput
): Promise<PaginatedTransactions> {
  const where = buildTransactionWhere(userId, query);
  const { page, pageSize, sortBy, sortOrder } = query;

  const orderBy: Prisma.TransactionOrderByWithRelationInput[] = [
    { [sortBy]: sortOrder },
    ...(sortBy !== "createdAt" ? [{ createdAt: "desc" as const }] : []),
  ];

  const [total, rows] = await prisma.$transaction([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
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
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return {
    items: rows.map(serializeTransaction),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
