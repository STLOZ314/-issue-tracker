import { z } from "zod";

export const statusSchema = z.enum(["open", "in-progress", "closed"]);
export const prioritySchema = z.enum(["low", "medium", "high"]);
export const classificationSchema = z.enum(["unclassified", "approved", "unapproved", "duplicate"]);

const userRefSchema = z.object({
  userId: z.string(),
  fullName: z.string(),
});

export const issueSchema = z.object({
  _id: z.string(),
  title: z.string(),
  description: z.string(),
  stepsToReproduce: z.string(),
  priority: prioritySchema,
  status: statusSchema,
  author: userRefSchema,
  assignedTo: userRefSchema.optional(),
  classification: z.string().optional(),
  fixed: z.object({ fixedOnVersion: z.string() }).optional(),
  testCases: z.array(z.object({ _id: z.string(), passed: z.boolean() })).optional(),
  timeLog: z.array(z.object({ hoursWorked: z.number() })).optional(),
  createdOn: z.string(),
});

export type Status = z.infer<typeof statusSchema>;
export type Priority = z.infer<typeof prioritySchema>;
export type Issue = z.infer<typeof issueSchema>;
export type StatusFilter = Status | "all";
