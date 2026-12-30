import type {
  CurrencyCode,
  PaymentMode,
  RecurringInterval,
  ThemePreference,
  TransactionType,
} from "@prisma/client";

export interface StarterCategorySeed {
  name: string;
  type: TransactionType;
  color: string;
  icon: string;
}

export const STARTER_CATEGORIES: StarterCategorySeed[] = [
  { name: "Food", type: "EXPENSE", color: "#f97316", icon: "Utensils" },
  { name: "Travel", type: "EXPENSE", color: "#0ea5e9", icon: "Plane" },
  { name: "Rent", type: "EXPENSE", color: "#8b5cf6", icon: "Home" },
  { name: "Study/Books", type: "EXPENSE", color: "#ec4899", icon: "BookOpen" },
  { name: "Entertainment", type: "EXPENSE", color: "#eab308", icon: "Film" },
  { name: "Utilities", type: "EXPENSE", color: "#06b6d4", icon: "Zap" },
  { name: "Salary", type: "INCOME", color: "#10b981", icon: "Briefcase" },
  { name: "Freelance", type: "INCOME", color: "#14b8a6", icon: "Laptop" },
  { name: "Other", type: "EXPENSE", color: "#64748b", icon: "Tag" },
];

export const CURRENCY_CONFIG: Record<
  CurrencyCode,
  { code: CurrencyCode; symbol: string; label: string; locale: string }
> = {
  INR: { code: "INR", symbol: "₹", label: "INR (₹) — Indian Rupee", locale: "en-IN" },
  USD: { code: "USD", symbol: "$", label: "USD ($) — US Dollar", locale: "en-US" },
  EUR: { code: "EUR", symbol: "€", label: "EUR (€) — Euro", locale: "en-IE" },
  GBP: { code: "GBP", symbol: "£", label: "GBP (£) — British Pound", locale: "en-GB" },
};

export const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  UPI: "UPI",
  CASH: "Cash",
  CARD: "Card",
  NET_BANKING: "Net Banking",
};

export const RECURRING_INTERVAL_LABELS: Record<RecurringInterval, string> = {
  DAILY: "Daily",
  WEEKLY: "Weekly",
  MONTHLY: "Monthly",
  YEARLY: "Yearly",
};

export const THEME_PREFERENCE_LABELS: Record<ThemePreference, string> = {
  LIGHT: "Light",
  DARK: "Dark",
  SYSTEM: "System",
};

export const CATEGORY_ICONS = [
  "Utensils",
  "Plane",
  "Home",
  "BookOpen",
  "Film",
  "Zap",
  "Briefcase",
  "Laptop",
  "Tag",
  "ShoppingBag",
  "HeartPulse",
  "Car",
  "Coffee",
  "Smartphone",
  "Gift",
  "Wallet",
  "PiggyBank",
  "TrendingUp",
  "GraduationCap",
  "Shield",
] as const;

export const CATEGORY_COLORS = [
  "#f97316",
  "#0ea5e9",
  "#8b5cf6",
  "#ec4899",
  "#eab308",
  "#06b6d4",
  "#10b981",
  "#14b8a6",
  "#64748b",
  "#ef4444",
  "#3b82f6",
  "#6366f1",
] as const;
