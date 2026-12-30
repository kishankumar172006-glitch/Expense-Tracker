"use client";

import type { CurrencyCode } from "@prisma/client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SixMonthCashFlowItem } from "@/lib/queries/dashboard";
import { formatCompactCurrency, formatCurrency } from "@/lib/format";

export function CashFlowBarChart({
  data,
  currency,
}: {
  data: SixMonthCashFlowItem[];
  currency: CurrencyCode;
}) {
  const hasAnyData = data.some((d) => d.income > 0 || d.expense > 0);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          6-Month Income vs. Expense
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Monthly cash-flow comparison ending at selected month
        </p>
      </div>

      {!hasAnyData ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Add transactions to visualize your 6-month cash-flow trend.
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#94a3b8"
                strokeOpacity={0.2}
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                width={60}
                tickFormatter={(val) =>
                  formatCompactCurrency(Number(val), currency)
                }
              />
              <Tooltip
                formatter={(value, name) => [
                  formatCurrency(Number(value ?? 0), currency),
                  name === "income" ? "Income" : "Expense",
                ]}
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #cbd5e1",
                  fontSize: "12px",
                }}
              />
              <Legend
                formatter={(value) => (value === "income" ? "Income" : "Expense")}
                wrapperStyle={{ fontSize: "12px" }}
              />
              <Bar
                dataKey="income"
                fill="#10b981"
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
              />
              <Bar
                dataKey="expense"
                fill="#f43f5e"
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
