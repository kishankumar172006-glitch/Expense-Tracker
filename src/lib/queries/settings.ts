import type { CurrencyCode, ThemePreference } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface UserSettingsData {
  id: string;
  name: string;
  email: string;
  defaultCurrency: CurrencyCode;
  monthlyBudget: number | null;
  themePreference: ThemePreference;
}

export async function getUserSettings(
  userId: string
): Promise<UserSettingsData | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      defaultCurrency: true,
      monthlyBudget: true,
      themePreference: true,
    },
  });

  if (!user) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    defaultCurrency: user.defaultCurrency,
    monthlyBudget: user.monthlyBudget ? Number(user.monthlyBudget) : null,
    themePreference: user.themePreference,
  };
}

export async function getUserCategories(userId: string) {
  const categories = await prisma.category.findMany({
    where: { userId },
    include: {
      _count: {
        select: { transactions: true },
      },
    },
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });

  return categories.map((cat) => ({
    id: cat.id,
    name: cat.name,
    type: cat.type,
    color: cat.color,
    icon: cat.icon,
    transactionCount: cat._count.transactions,
  }));
}
