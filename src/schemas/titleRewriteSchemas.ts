import { z } from "zod";

export const titleRewriteParamsSchema = z.object({
  id: z.string().length(24).regex(/^[a-fA-F0-9]{24}$/, "Invalid issue id"),
});

export const titleRewriteInputSchema = z.strictObject({});

export const titleSuggestionSchema = z.object({
  title: z.string().trim().min(1).max(80),
  reason: z.string().trim().min(1).max(120),
});

export type TitleSuggestion = z.infer<typeof titleSuggestionSchema>;
