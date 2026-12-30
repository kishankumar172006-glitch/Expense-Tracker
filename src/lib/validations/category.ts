import { z } from "zod";
import { CATEGORY_ICONS } from "../constants";
import { transactionTypeSchema } from "./transaction";

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required")
    .max(40, "Category name must be 40 characters or fewer"),
  type: transactionTypeSchema,
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a valid hex code (e.g. #f97316)"),
  icon: z.enum(CATEGORY_ICONS, {
    errorMap: () => ({ message: "Please select a valid icon" }),
  }),
});

export type CategoryInput = z.infer<typeof categorySchema>;
