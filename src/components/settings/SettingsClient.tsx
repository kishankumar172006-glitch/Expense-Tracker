"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type {
  CurrencyCode,
  ThemePreference,
  TransactionType,
} from "@prisma/client";
import {
  AlertTriangle,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  CURRENCY_CONFIG,
  THEME_PREFERENCE_LABELS,
} from "@/lib/constants";
import type { UserSettingsData } from "@/lib/queries/settings";
import { categorySchema } from "@/lib/validations/category";
import { settingsSchema } from "@/lib/validations/settings";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

export interface CategoryWithCount {
  id: string;
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
  transactionCount: number;
}

export function SettingsClient({
  initialSettings,
  initialCategories,
}: {
  initialSettings: UserSettingsData;
  initialCategories: CategoryWithCount[];
}) {
  const router = useRouter();
  const { setThemePreference } = useTheme();
  const { showToast } = useToast();

  // Preferences state
  const [name, setName] = useState(initialSettings.name);
  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>(
    initialSettings.defaultCurrency
  );
  const [monthlyBudget, setMonthlyBudget] = useState(
    initialSettings.monthlyBudget !== null
      ? String(initialSettings.monthlyBudget)
      : ""
  );
  const [themePref, setThemePref] = useState<ThemePreference>(
    initialSettings.themePreference
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsErrors, setSettingsErrors] = useState<Record<string, string>>(
    {}
  );

  // Category CRUD state
  const [categories, setCategories] =
    useState<CategoryWithCount[]>(initialCategories);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryWithCount | null>(null);
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<TransactionType>("EXPENSE");
  const [catColor, setCatColor] = useState<string>(CATEGORY_COLORS[0]);
  const [catIcon, setCatIcon] = useState<string>(CATEGORY_ICONS[0]);
  const [catErrors, setCatErrors] = useState<Record<string, string>>({});
  const [savingCat, setSavingCat] = useState(false);

  const [deletingCat, setDeletingCat] = useState<CategoryWithCount | null>(
    null
  );
  const [deletingCatLoading, setDeletingCatLoading] = useState(false);

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setSettingsErrors({});

    const parsed = settingsSchema.safeParse({
      name,
      defaultCurrency,
      monthlyBudget: monthlyBudget.trim() === "" ? "" : Number(monthlyBudget),
      themePreference: themePref,
    });

    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      const errs: Record<string, string> = {};
      for (const [k, v] of Object.entries(flat)) {
        if (v?.[0]) errs[k] = v[0];
      }
      setSettingsErrors(errs);
      return;
    }

    setSavingSettings(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = await res.json();
      if (!res.ok) {
        showToast({
          title: "Save failed",
          description: body.error ?? "Unable to update preferences.",
          variant: "error",
        });
        setSavingSettings(false);
        return;
      }

      setThemePreference(body.settings.themePreference);
      showToast({
        title: "Preferences saved",
        description: "Your settings have been updated.",
        variant: "success",
      });
      router.refresh();
    } catch {
      showToast({
        title: "Network error",
        description: "Could not save preferences.",
        variant: "error",
      });
    } finally {
      setSavingSettings(false);
    }
  }

  function openNewCategory() {
    setEditingCat(null);
    setCatName("");
    setCatType("EXPENSE");
    setCatColor(CATEGORY_COLORS[0]);
    setCatIcon(CATEGORY_ICONS[0]);
    setCatErrors({});
    setCatModalOpen(true);
  }

  function openEditCategory(cat: CategoryWithCount) {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatType(cat.type);
    setCatColor(cat.color);
    setCatIcon(cat.icon);
    setCatErrors({});
    setCatModalOpen(true);
  }

  async function handleSaveCategory(e: FormEvent) {
    e.preventDefault();
    setCatErrors({});

    const parsed = categorySchema.safeParse({
      name: catName,
      type: catType,
      color: catColor,
      icon: catIcon,
    });

    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      const errs: Record<string, string> = {};
      for (const [k, v] of Object.entries(flat)) {
        if (v?.[0]) errs[k] = v[0];
      }
      setCatErrors(errs);
      return;
    }

    setSavingCat(true);
    try {
      const url = editingCat
        ? `/api/categories/${editingCat.id}`
        : "/api/categories";
      const method = editingCat ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = await res.json();
      if (!res.ok) {
        showToast({
          title: editingCat ? "Update failed" : "Could not create category",
          description: body.error ?? "Please verify category details.",
          variant: "error",
        });
        setSavingCat(false);
        return;
      }

      const saved: CategoryWithCount = body.category;
      setCategories((prev) => {
        if (editingCat) {
          return prev.map((c) => (c.id === saved.id ? saved : c));
        }
        return [...prev, saved].sort((a, b) =>
          a.type === b.type
            ? a.name.localeCompare(b.name)
            : a.type.localeCompare(b.type)
        );
      });

      showToast({
        title: editingCat ? "Category updated" : "Category added",
        variant: "success",
      });
      setCatModalOpen(false);
      router.refresh();
    } catch {
      showToast({ title: "Network error", variant: "error" });
    } finally {
      setSavingCat(false);
    }
  }

  async function confirmDeleteCategory() {
    if (!deletingCat) return;
    setDeletingCatLoading(true);
    try {
      const res = await fetch(`/api/categories/${deletingCat.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = await res.json();
        showToast({
          title: "Delete failed",
          description: body.error ?? "Unable to delete category.",
          variant: "error",
        });
        setDeletingCatLoading(false);
        return;
      }
      setCategories((prev) => prev.filter((c) => c.id !== deletingCat.id));
      showToast({ title: "Category deleted", variant: "success" });
      setDeletingCat(null);
      router.refresh();
    } catch {
      showToast({ title: "Network error", variant: "error" });
    } finally {
      setDeletingCatLoading(false);
    }
  }

  const expenseCategories = categories.filter((c) => c.type === "EXPENSE");
  const incomeCategories = categories.filter((c) => c.type === "INCOME");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
          Configure your currency, monthly budget, theme, and custom categories
        </p>
      </div>

      {/* Profile & Preferences */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        noValidate
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Profile & Preferences</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Account email: {initialSettings.email}
            </p>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-name"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
            >
              Display Name
            </label>
            <input
              id="settings-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950"
            />
            {settingsErrors.name && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {settingsErrors.name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="settings-currency"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
            >
              Default Currency
            </label>
            <select
              id="settings-currency"
              value={defaultCurrency}
              onChange={(e) =>
                setDefaultCurrency(e.target.value as CurrencyCode)
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950"
            >
              {Object.values(CURRENCY_CONFIG).map((cfg) => (
                <option key={cfg.code} value={cfg.code}>
                  {cfg.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-budget"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400"
            >
              Monthly Budget ({CURRENCY_CONFIG[defaultCurrency].symbol})
            </label>
            <input
              id="settings-budget"
              type="number"
              step="0.01"
              min="1"
              value={monthlyBudget}
              onChange={(e) => setMonthlyBudget(e.target.value)}
              placeholder="e.g. 50000 (leave blank to clear)"
              className="tabular-nums w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950"
            />
            {settingsErrors.monthlyBudget && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {settingsErrors.monthlyBudget}
              </p>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Appearance Theme
            </span>
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
              {(["LIGHT", "DARK", "SYSTEM"] as ThemePreference[]).map((pref) => (
                <button
                  key={pref}
                  type="button"
                  onClick={() => {
                    setThemePref(pref);
                    setThemePreference(pref);
                  }}
                  className={`rounded-lg py-2 text-xs font-semibold transition ${
                    themePref === pref
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {THEME_PREFERENCE_LABELS[pref]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {savingSettings ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Preferences
          </button>
        </div>
      </form>

      {/* Categories Management */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Custom Categories</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Organize your income and expense streams with custom icons &
              colors
            </p>
          </div>
          <button
            type="button"
            onClick={openNewCategory}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            New Category
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Expense Categories ({expenseCategories.length})
            </h3>
            <div className="space-y-2">
              {expenseCategories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-slate-800"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: cat.color }}
                    >
                      <CategoryIcon name={cat.icon} className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{cat.name}</p>
                      <p className="text-xs text-slate-500">
                        {cat.transactionCount}{" "}
                        {cat.transactionCount === 1
                          ? "transaction"
                          : "transactions"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditCategory(cat)}
                      aria-label={`Edit ${cat.name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingCat(cat)}
                      aria-label={`Delete ${cat.name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Income Categories ({incomeCategories.length})
            </h3>
            <div className="space-y-2">
              {incomeCategories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-slate-800"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: cat.color }}
                    >
                      <CategoryIcon name={cat.icon} className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{cat.name}</p>
                      <p className="text-xs text-slate-500">
                        {cat.transactionCount}{" "}
                        {cat.transactionCount === 1
                          ? "transaction"
                          : "transactions"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditCategory(cat)}
                      aria-label={`Edit ${cat.name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingCat(cat)}
                      aria-label={`Delete ${cat.name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Category Create/Edit Modal */}
      {catModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">
                {editingCat ? "Edit Category" : "New Category"}
              </h3>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Category Name
                </label>
                <input
                  type="text"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. Subscriptions"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
                />
                {catErrors.name && (
                  <p className="mt-1 text-xs text-rose-600">{catErrors.name}</p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Type
                </label>
                <select
                  value={catType}
                  disabled={Boolean(editingCat && editingCat.transactionCount > 0)}
                  onChange={(e) =>
                    setCatType(e.target.value as TransactionType)
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="EXPENSE">Expense</option>
                  <option value="INCOME">Income</option>
                </select>
                {editingCat && editingCat.transactionCount > 0 && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Type cannot change while transactions exist in this category.
                  </p>
                )}
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Color
                </span>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setCatColor(hex)}
                      aria-label={`Select color ${hex}`}
                      className={`h-7 w-7 rounded-full transition ${
                        catColor === hex
                          ? "ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900"
                          : ""
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                  Icon
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {CATEGORY_ICONS.map((iconName) => (
                    <button
                      key={iconName}
                      type="button"
                      onClick={() => setCatIcon(iconName)}
                      aria-label={`Select icon ${iconName}`}
                      className={`flex items-center justify-center rounded-xl border py-2.5 transition ${
                        catIcon === iconName
                          ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                      }`}
                    >
                      <CategoryIcon name={iconName} className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {savingCat && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingCat ? "Save Category" : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Category Confirmation */}
      {deletingCat && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold">
                  Delete &ldquo;{deletingCat.name}&rdquo;?
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {deletingCat.transactionCount > 0
                    ? `Warning: Deleting this category will cascade-delete ${deletingCat.transactionCount} linked transaction(s).`
                    : "This category has no linked transactions and will be permanently removed."}
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingCat(null)}
                disabled={deletingCatLoading}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteCategory}
                disabled={deletingCatLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deletingCatLoading && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Delete Category
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
