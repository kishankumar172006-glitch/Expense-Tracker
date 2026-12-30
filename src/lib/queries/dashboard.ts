import { Prisma, type CurrencyCode, type ThemePreference, type TransactionType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getMonthStringUtc } from "@/lib/format";
import { serializeTransaction, type SerializedTransaction } from "./transactions";

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  total: number;
  count: number;
  percentage: number;
}

export interface SixMonthCashFlowItem {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
}

export interface DashboardStatsResponse {
  month: string;
  currency: CurrencyCode;
  themePreference: ThemePreference;
  userName: string;
  totalIncome: number;
  totalExpenses: number;
  balance: number;
  savingsRate: number;
  monthlyBudget: number | null;
  budgetUsedPercent: number | null;
  categoryBreakdown: CategoryBreakdownItem[];
  sixMonthCashFlow: SixMonthCashFlowItem[];
  recentTransactions: SerializedTransaction[];
}

export function resolveValidMonth(monthParam?: string | null): string {
  if (monthParam && /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam.trim())) {
    return monthParam.trim();
  }
  return getMonthStringUtc();
}

export async function getDashboardStats(
  userId: string,
  monthParam?: string | null
): Promise<DashboardStatsResponse> {
  const month = resolveValidMonth(monthParam);
  const [year, monthNum] = month.split("-").map(Number);

  const monthStart = new Date(Date.UTC(year, monthNum - 1, 1, 0, 0, 0, 0));
  const monthEnd = new Date(Date.UTC(year, monthNum, 1, 0, 0, 0, 0));
  const sixMonthStart = new Date(Date.UTC(year, monthNum - 6, 1, 0, 0, 0, 0));

  const [
    user,
    typeTotals,
    expenseByCategory,
    userCategories,
    monthlyCashFlowRows,
    recentTxRows,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        defaultCurrency: true,
        monthlyBudget: true,
        themePreference: true,
      },
    }),
    prisma.transaction.groupBy({
      by: ["type"],
      where: {
        userId,
        date: { gte: monthStart, lt: monthEnd },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({
      by: ["categoryId"],
      where: {
        userId,
        type: "EXPENSE",
        date: { gte: monthStart, lt: monthEnd },
      },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.category.findMany({
      where: { userId },
      select: { id: true, name: true, color: true, icon: true, type: true },
    }),
    prisma.$queryRaw<
      Array<{ month_key: string; type: TransactionType; total: Prisma.Decimal }>
    >`
      SELECT
        TO_CHAR(DATE_TRUNC('month', "date"), 'YYYY-MM') AS month_key,
        "type",
        COALESCE(SUM("amount"), 0) AS total
      FROM "Transaction"
      WHERE "userId" = ${userId}
        AND "date" >= ${sixMonthStart}
        AND "date" < ${monthEnd}
      GROUP BY 1, 2
      ORDER BY 1 ASC
    `,
    prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: monthStart, lt: monthEnd },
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
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 5,
    }),
  ]);

  let totalIncome = 0;
  let totalExpenses = 0;
  for (const row of typeTotals) {
    const sum = Number(row._sum.amount ?? 0);
    if (row.type === "INCOME") totalIncome = sum;
    if (row.type === "EXPENSE") totalExpenses = sum;
  }

  const balance = Number((totalIncome - totalExpenses).toFixed(2));
  const savingsRate =
    totalIncome > 0
      ? Number((((totalIncome - totalExpenses) / totalIncome) * 100).toFixed(1))
      : 0;

  const monthlyBudget = user?.monthlyBudget ? Number(user.monthlyBudget) : null;
  const budgetUsedPercent =
    monthlyBudget && monthlyBudget > 0
      ? Number(((totalExpenses / monthlyBudget) * 100).toFixed(1))
      : null;

  const categoryLookup = new Map(userCategories.map((c) => [c.id, c]));
  const categoryBreakdown: CategoryBreakdownItem[] = expenseByCategory
    .map((group) => {
      const cat = categoryLookup.get(group.categoryId);
      const total = Number(group._sum.amount ?? 0);
      return {
        categoryId: group.categoryId,
        name: cat?.name ?? "Uncategorized",
        color: cat?.color ?? "#64748b",
        icon: cat?.icon ?? "Tag",
        total,
        count: group._count.id,
        percentage:
          totalExpenses > 0
            ? Number(((total / totalExpenses) * 100).toFixed(1))
            : 0,
      };
    })
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total);

  const cashFlowMap = new Map<string, { income: number; expense: number }>();
  for (const row of monthlyCashFlowRows) {
    const existing = cashFlowMap.get(row.month_key) ?? { income: 0, expense: 0 };
    const value = Number(row.total ?? 0);
    if (row.type === "INCOME") {
      existing.income = value;
    } else {
      existing.expense = value;
    }
    cashFlowMap.set(row.month_key, existing);
  }

  const sixMonthCashFlow: SixMonthCashFlowItem[] = [];
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(Date.UTC(year, monthNum - 1 - offset, 15));
    const key = getMonthStringUtc(d);
    const label = new Intl.DateTimeFormat("en-US", {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    }).format(d);
    const values = cashFlowMap.get(key) ?? { income: 0, expense: 0 };
    sixMonthCashFlow.push({
      monthKey: key,
      label,
      income: Number(values.income.toFixed(2)),
      expense: Number(values.expense.toFixed(2)),
    });
  }

  return {
    month,
    currency: user?.defaultCurrency ?? "INR",
    themePreference: user?.themePreference ?? "SYSTEM",
    userName: user?.name ?? "User",
    totalIncome: Number(totalIncome.toFixed(2)),
    totalExpenses: Number(totalExpenses.toFixed(2)),
    balance,
    savingsRate,
    monthlyBudget,
    budgetUsedPercent,
    categoryBreakdown,
    sixMonthCashFlow,
    recentTransactions: recentTxRows.map(serializeTransaction),
  };
}
