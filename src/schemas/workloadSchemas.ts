import { z } from "zod";

export const storyPointsSchema = z.number().int().min(0).max(100);
export const setEstimateSchema = z.strictObject({ storyPoints: storyPointsSchema });
export const workloadPageSchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
});

export const workloadSummarySchema = z.object({
  userId: z.string().nullable(),
  name: z.string(),
  points: z.number().nonnegative(),
  issueCount: z.number().int().nonnegative(),
  estimatedCount: z.number().int().nonnegative(),
});
