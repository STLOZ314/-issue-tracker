import { prioritySchema, statusSchema, type Priority, type Status } from "./types";

export function statusOrAny(value: string | null): Status | "any" {
  const parsed = statusSchema.safeParse(value);
  return parsed.success ? parsed.data : "any";
}

export function priorityOrAny(value: string | null): Priority | "any" {
  const parsed = prioritySchema.safeParse(value);
  return parsed.success ? parsed.data : "any";
}

export function sortOrNewest(value: string | null): "createdOn" | "-createdOn" {
  return value === "createdOn" ? "createdOn" : "-createdOn";
}
