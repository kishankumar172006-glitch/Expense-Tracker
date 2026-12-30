"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import type { DashboardStatsResponse } from "@/lib/queries/dashboard";
import { PAYMENT_MODE_LABELS } from "@/lib/constants";
import { formatCurrency, formatDateUtc, formatMonthLabel } from "@/lib/format";
import { useToast } from "@/components/providers/ToastProvider";
import { KpiCards } from "@/components/dashboard/KpiCards";
import { BudgetProgressCard } from "@/components/dashboard/BudgetProgressCard";
import { CategoryDonutChart } from "@/components/dashboard/CategoryDonutChart";
import { CashFlowBarChart } from "@/components/dashboard/CashFlowBarChart";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

function shiftMonth(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 15));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function DashboardClient({
  initialStats,
}: {
  initialStats: DashboardStatsResponse;
}) {
  const { showToast } = useToast();
  const [stats, setStats] = useState<DashboardStatsResponse>(initialStats);
  const [loadingMonth, setLoadingMonth] = useState(false);

  async function loadMonth(targetMonth: string) {
    setLoadingMonth(true);
    try {
      const res = await fetch(
        `/api/dashboard?month=${encodeURIComponent(targetMonth)}`
      );
      if (!res.ok) {
        throw new Error("Failed to load dashboard");
      }
      const data: DashboardStatsResponse = await res.json();
      setStats(data);
    } catch {
      showToast({
        title: "Could not refresh month data",
        description: "Please try again.",
        variant: "error",
      });
    } finally {
      setLoadingMonth(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Financial Overview
          </h1>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Welcome back, {stats.userName} · {formatMonthLabel(stats.month)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => loadMonth(shiftMonth(stats.month, -1))}
              disabled={loadingMonth}
              aria-label="Previous month"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5 px-2.5 text-sm font-semibold">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="month"
                aria-label="Select month"
                value={stats.month}
                onChange={(e) => {
                  if (e.target.value) loadMonth(e.target.value);
                }}
                className="bg-transparent text-xs font-semibold outline-none sm:text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => loadMonth(shiftMonth(stats.month, 1))}
              disabled={loadingMonth}
              aria-label="Next month"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <Link
            href="/dashboard/transactions?new=1"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Add Transaction
          </Link>
        </div>
      </div>

      <div className={loadingMonth ? "opacity-60 transition-opacity" : ""}>
        <div className="space-y-6">
          <KpiCards
            totalIncome={stats.totalIncome}
            totalExpenses={stats.totalExpenses}
            balance={stats.balance}
            savingsRate={stats.savingsRate}
            currency={stats.currency}
          />

          <BudgetProgressCard
            totalExpenses={stats.totalExpenses}
            monthlyBudget={stats.monthlyBudget}
            budgetUsedPercent={stats.budgetUsedPercent}
            currency={stats.currency}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <CategoryDonutChart
              data={stats.categoryBreakdown}
              currency={stats.currency}
            />
            <CashFlowBarChart
              data={stats.sixMonthCashFlow}
              currency={stats.currency}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Recent Transactions
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Latest activity in {formatMonthLabel(stats.month)}
                </p>
              </div>
              <Link
                href="/dashboard/transactions"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {stats.recentTransactions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                No transactions logged in {formatMonthLabel(stats.month)}.{" "}
                <Link
                  href="/dashboard/transactions?new=1"
                  className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Add your first entry
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {stats.recentTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: tx.category.color }}
                      >
                        <CategoryIcon
                          name={tx.category.icon}
                          className="h-4 w-4"
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {tx.notes || tx.category.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {tx.category.name} · {PAYMENT_MODE_LABELS[tx.paymentMode]} ·{" "}
                          {formatDateUtc(tx.date)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`tabular-nums shrink-0 text-sm font-bold ${
                        tx.type === "INCOME"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-slate-900 dark:text-white"
                      }`}
                    >
                      {tx.type === "INCOME" ? "+" : "-"}
                      {formatCurrency(tx.amount, stats.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
