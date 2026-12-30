"use client";

import type { CurrencyCode } from "@prisma/client";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { CategoryBreakdownItem } from "@/lib/queries/dashboard";
import { formatCurrency } from "@/lib/format";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

export function CategoryDonutChart({
  data,
  currency,
}: {
  data: CategoryBreakdownItem[];
  currency: CurrencyCode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Category Breakdown
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Expense distribution for the selected month
        </p>
      </div>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          No expense transactions recorded for this month.
        </div>
      ) : (
        <div className="grid items-center gap-4 sm:grid-cols-2">
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="total"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="58%"
                  outerRadius="85%"
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {data.map((entry) => (
                    <Cell key={entry.categoryId} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [
                    formatCurrency(Number(value ?? 0), currency),
                    "Spent",
                  ]}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #cbd5e1",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
            {data.map((item) => (
              <div
                key={item.categoryId}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: item.color }}
                  >
                    <CategoryIcon name={item.icon} className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.percentage.toFixed(1)}% · {item.count}{" "}
                      {item.count === 1 ? "txn" : "txns"}
                    </p>
                  </div>
                </div>
                <span className="tabular-nums shrink-0 font-semibold text-slate-900 dark:text-white">
                  {formatCurrency(item.total, currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
