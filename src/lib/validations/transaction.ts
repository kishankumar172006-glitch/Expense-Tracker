import { z } from "zod";

export const transactionTypeSchema = z.enum(["INCOME", "EXPENSE"]);
export const paymentModeSchema = z.enum(["UPI", "CASH", "CARD", "NET_BANKING"]);
export const recurringIntervalSchema = z.enum([
  "DAILY",
  "WEEKLY",
  "MONTHLY",
  "YEARLY",
]);

export const transactionSchema = z
  .object({
    categoryId: z.string().min(1, "Please select a category"),
    type: transactionTypeSchema,
    amount: z.coerce
      .number()
      .finite("Amount must be a valid number")
      .positive("Amount must be greater than 0")
      .max(999999999.99, "Amount exceeds maximum supported value")
      .refine(
        (val) => Math.round(val * 100) === Math.round(val * 100 + Number.EPSILON) &&
          Number(val.toFixed(2)) === Number(val.toPrecision(15)) ? true : Math.abs(val * 100 - Math.round(val * 100)) < 1e-6,
        "Amount can have at most 2 decimal places"
      ),
    date: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Please provide a valid date",
    }),
    paymentMode: paymentModeSchema,
    notes: z
      .string()
      .trim()
      .max(500, "Notes cannot exceed 500 characters")
      .optional()
      .nullable(),
    isRecurring: z.boolean().default(false),
    recurringInterval: recurringIntervalSchema.optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.isRecurring && !data.recurringInterval) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select a recurring interval when recurring is enabled",
        path: ["recurringInterval"],
      });
    }
  });

export const transactionQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(120).optional(),
  type: transactionTypeSchema.optional(),
  categoryId: z.string().optional(),
  paymentMode: paymentModeSchema.optional(),
  startDate: z
    .string()
    .optional()
    .refine((val) => !val || !Number.isNaN(Date.parse(val)), "Invalid start date"),
  endDate: z
    .string()
    .optional()
    .refine((val) => !val || !Number.isNaN(Date.parse(val)), "Invalid end date"),
  sortBy: z.enum(["date", "amount", "createdAt"]).default("date"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const bulkImportTransactionSchema = z.object({
  rows: z
    .array(transactionSchema)
    .min(1, "At least one valid row is required for import")
    .max(1000, "Maximum 1000 rows per import batch"),
});

export type TransactionInput = z.infer<typeof transactionSchema>;
export type TransactionQueryInput = z.infer<typeof transactionQuerySchema>;
export type BulkImportInput = z.infer<typeof bulkImportTransactionSchema>;
