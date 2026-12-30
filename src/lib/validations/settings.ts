import { z } from "zod";

export const currencyCodeSchema = z.enum(["INR", "USD", "EUR", "GBP"]);
export const themePreferenceSchema = z.enum(["LIGHT", "DARK", "SYSTEM"]);

export const settingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be under 80 characters")
    .optional(),
  defaultCurrency: currencyCodeSchema.optional(),
  monthlyBudget: z
    .union([
      z.literal(""),
      z.null(),
      z.coerce
        .number()
        .finite("Monthly budget must be a valid number")
        .positive("Monthly budget must be greater than 0")
        .max(999999999.99, "Budget exceeds maximum supported value"),
    ])
    .optional()
    .transform((val) => (val === "" ? null : val)),
  themePreference: themePreferenceSchema.optional(),
});

export type SettingsInput = z.infer<typeof settingsSchema>;
