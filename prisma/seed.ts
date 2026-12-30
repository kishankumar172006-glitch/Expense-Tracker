import { PrismaClient, type PaymentMode, type RecurringInterval, type TransactionType } from "@prisma/client";
import bcrypt from "bcryptjs";
import { STARTER_CATEGORIES } from "../src/lib/constants";

const prisma = new PrismaClient();

function daysInMonthUtc(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function makePastMonthDate(monthsAgo: number, dayOfMonth: number): Date {
  const now = new Date();
  const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1, 12, 0, 0));
  const clampedDay = Math.min(dayOfMonth, daysInMonthUtc(target.getUTCFullYear(), target.getUTCMonth()));
  return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), clampedDay, 12, 0, 0));
}

async function main() {
  const demoEmail = "demo@expensetracker.app";
  const passwordHash = await bcrypt.hash("Demo@1234", 12);

  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {
      name: "Aarav Sharma",
      defaultCurrency: "INR",
      monthlyBudget: 50000,
    },
    create: {
      name: "Aarav Sharma",
      email: demoEmail,
      passwordHash,
      defaultCurrency: "INR",
      monthlyBudget: 50000,
      themePreference: "SYSTEM",
    },
  });

  const categoryMap = new Map<string, string>();
  for (const cat of STARTER_CATEGORIES) {
    const saved = await prisma.category.upsert({
      where: {
        userId_name_type: {
          userId: user.id,
          name: cat.name,
          type: cat.type,
        },
      },
      update: {
        color: cat.color,
        icon: cat.icon,
      },
      create: {
        userId: user.id,
        name: cat.name,
        type: cat.type,
        color: cat.color,
        icon: cat.icon,
      },
    });
    categoryMap.set(`${cat.type}:${cat.name}`, saved.id);
  }

  const existingCount = await prisma.transaction.count({
    where: { userId: user.id },
  });

  if (existingCount > 0) {
    console.log(`Seed skipped transaction insert: ${existingCount} transactions already exist for ${demoEmail}.`);
    return;
  }

  const sampleTransactions: Array<{
    categoryKey: string;
    type: TransactionType;
    amount: number;
    date: Date;
    paymentMode: PaymentMode;
    notes: string;
    isRecurring?: boolean;
    recurringInterval?: RecurringInterval;
  }> = [
    // Current month (monthsAgo = 0)
    {
      categoryKey: "INCOME:Salary",
      type: "INCOME",
      amount: 85000,
      date: makePastMonthDate(0, 1),
      paymentMode: "NET_BANKING",
      notes: "Monthly software engineering salary",
      isRecurring: true,
      recurringInterval: "MONTHLY",
    },
    {
      categoryKey: "INCOME:Freelance",
      type: "INCOME",
      amount: 14500,
      date: makePastMonthDate(0, 11),
      paymentMode: "UPI",
      notes: "API performance optimization sprint",
    },
    {
      categoryKey: "EXPENSE:Rent",
      type: "EXPENSE",
      amount: 18500,
      date: makePastMonthDate(0, 3),
      paymentMode: "NET_BANKING",
      notes: "2BHK apartment monthly rent",
      isRecurring: true,
      recurringInterval: "MONTHLY",
    },
    {
      categoryKey: "EXPENSE:Food",
      type: "EXPENSE",
      amount: 4250.5,
      date: makePastMonthDate(0, 6),
      paymentMode: "UPI",
      notes: "Weekly groceries and fresh produce",
    },
    {
      categoryKey: "EXPENSE:Utilities",
      type: "EXPENSE",
      amount: 2680,
      date: makePastMonthDate(0, 8),
      paymentMode: "UPI",
      notes: "Electricity & fiber broadband bill",
      isRecurring: true,
      recurringInterval: "MONTHLY",
    },
    {
      categoryKey: "EXPENSE:Travel",
      type: "EXPENSE",
      amount: 1890,
      date: makePastMonthDate(0, 10),
      paymentMode: "CARD",
      notes: "Metro card top-up and cab rides",
    },
    {
      categoryKey: "EXPENSE:Study/Books",
      type: "EXPENSE",
      amount: 1499,
      date: makePastMonthDate(0, 14),
      paymentMode: "CARD",
      notes: "Designing Data-Intensive Applications book",
    },
    {
      categoryKey: "EXPENSE:Entertainment",
      type: "EXPENSE",
      amount: 1249,
      date: makePastMonthDate(0, 17),
      paymentMode: "UPI",
      notes: "IMAX movie tickets & dinner",
    },
    {
      categoryKey: "EXPENSE:Food",
      type: "EXPENSE",
      amount: 960,
      date: makePastMonthDate(0, 20),
      paymentMode: "CASH",
      notes: "Local cafe & bakery snacks",
    },
    {
      categoryKey: "EXPENSE:Other",
      type: "EXPENSE",
      amount: 2150,
      date: makePastMonthDate(0, 22),
      paymentMode: "UPI",
      notes: "Pharmacy and home essentials",
    },

    // Past 5 months for 6-month trend visualization
    {
      categoryKey: "INCOME:Salary",
      type: "INCOME",
      amount: 85000,
      date: makePastMonthDate(1, 1),
      paymentMode: "NET_BANKING",
      notes: "Monthly salary credit",
      isRecurring: true,
      recurringInterval: "MONTHLY",
    },
    {
      categoryKey: "EXPENSE:Rent",
      type: "EXPENSE",
      amount: 18500,
      date: makePastMonthDate(1, 3),
      paymentMode: "NET_BANKING",
      notes: "Apartment rent",
      isRecurring: true,
      recurringInterval: "MONTHLY",
    },
    {
      categoryKey: "EXPENSE:Food",
      type: "EXPENSE",
      amount: 6420,
      date: makePastMonthDate(1, 15),
      paymentMode: "UPI",
      notes: "Groceries & dining",
    },
    {
      categoryKey: "EXPENSE:Travel",
      type: "EXPENSE",
      amount: 8200,
      date: makePastMonthDate(1, 21),
      paymentMode: "CARD",
      notes: "Weekend train & hotel booking",
    },
    {
      categoryKey: "INCOME:Salary",
      type: "INCOME",
      amount: 82000,
      date: makePastMonthDate(2, 1),
      paymentMode: "NET_BANKING",
      notes: "Monthly salary credit",
    },
    {
      categoryKey: "EXPENSE:Rent",
      type: "EXPENSE",
      amount: 18500,
      date: makePastMonthDate(2, 4),
      paymentMode: "NET_BANKING",
      notes: "Apartment rent",
    },
    {
      categoryKey: "EXPENSE:Utilities",
      type: "EXPENSE",
      amount: 3450,
      date: makePastMonthDate(2, 12),
      paymentMode: "UPI",
      notes: "Electricity, gas & internet",
    },
    {
      categoryKey: "INCOME:Salary",
      type: "INCOME",
      amount: 82000,
      date: makePastMonthDate(3, 1),
      paymentMode: "NET_BANKING",
      notes: "Monthly salary credit",
    },
    {
      categoryKey: "EXPENSE:Rent",
      type: "EXPENSE",
      amount: 18500,
      date: makePastMonthDate(3, 3),
      paymentMode: "NET_BANKING",
      notes: "Apartment rent",
    },
    {
      categoryKey: "EXPENSE:Study/Books",
      type: "EXPENSE",
      amount: 5800,
      date: makePastMonthDate(3, 16),
      paymentMode: "CARD",
      notes: "Cloud certification prep course",
    },
    {
      categoryKey: "INCOME:Freelance",
      type: "INCOME",
      amount: 22000,
      date: makePastMonthDate(4, 18),
      paymentMode: "NET_BANKING",
      notes: "Dashboard consulting project",
    },
    {
      categoryKey: "INCOME:Salary",
      type: "INCOME",
      amount: 82000,
      date: makePastMonthDate(4, 1),
      paymentMode: "NET_BANKING",
      notes: "Monthly salary credit",
    },
    {
      categoryKey: "EXPENSE:Rent",
      type: "EXPENSE",
      amount: 18500,
      date: makePastMonthDate(4, 3),
      paymentMode: "NET_BANKING",
      notes: "Apartment rent",
    },
    {
      categoryKey: "EXPENSE:Entertainment",
      type: "EXPENSE",
      amount: 4600,
      date: makePastMonthDate(4, 19),
      paymentMode: "UPI",
      notes: "Concert tickets & streaming renewals",
    },
    {
      categoryKey: "INCOME:Salary",
      type: "INCOME",
      amount: 80000,
      date: makePastMonthDate(5, 1),
      paymentMode: "NET_BANKING",
      notes: "Monthly salary credit",
    },
    {
      categoryKey: "EXPENSE:Rent",
      type: "EXPENSE",
      amount: 18500,
      date: makePastMonthDate(5, 3),
      paymentMode: "NET_BANKING",
      notes: "Apartment rent",
    },
    {
      categoryKey: "EXPENSE:Food",
      type: "EXPENSE",
      amount: 7100,
      date: makePastMonthDate(5, 14),
      paymentMode: "UPI",
      notes: "Monthly groceries and dining out",
    },
  ];

  await prisma.transaction.createMany({
    data: sampleTransactions.map((tx) => {
      const categoryId = categoryMap.get(tx.categoryKey);
      if (!categoryId) {
        throw new Error(`Missing seeded category for key ${tx.categoryKey}`);
      }
      return {
        userId: user.id,
        categoryId,
        type: tx.type,
        amount: tx.amount,
        date: tx.date,
        paymentMode: tx.paymentMode,
        notes: tx.notes,
        isRecurring: tx.isRecurring ?? false,
        recurringInterval: tx.recurringInterval ?? null,
      };
    }),
  });

  console.log(`Seeded ${sampleTransactions.length} transactions for ${demoEmail}.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
