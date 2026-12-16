import { z } from "zod";
import { classificationSchema, issueSchema, statusSchema } from "./types";

import type { CreateIssueInput } from "./schemas/issueForm";
import type { Issue, Status } from "./types";
import { storyPointsSchema, workloadSummarySchema } from "../../src/schemas/workloadSchemas";
import { titleSuggestionSchema, type TitleSuggestion } from "../../src/schemas/titleRewriteSchemas";
import { roleNames } from "../../src/permissions";

type FieldProblem = { path: string; message: string };

export type IssueDraft = CreateIssueInput;

export const accountRoleSchema = z.enum([...roleNames, "user"]);
export type AccountRole = z.infer<typeof accountRoleSchema>;
const managedUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.string(),
});
export type ManagedUser = z.infer<typeof managedUserSchema>;

const fieldProblemsSchema = z.array(
  z.object({ path: z.string(), message: z.string() }),
);

export class ApiError extends Error {
  readonly status: number;
  readonly details: FieldProblem[];

  constructor(status: number, message: string, details: FieldProblem[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(path, init);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let details: FieldProblem[] = [];

    try {
      const body: unknown = await res.json();
      if (typeof body === "object" && body !== null) {
        if ("error" in body && typeof body.error === "string") {
          message = body.error;
        }
        if ("details" in body) {
          const parsedDetails = fieldProblemsSchema.safeParse(body.details);
          if (parsedDetails.success) details = parsedDetails.data;
        }
      }
    } catch {
      // The server did not send JSON. The generic message is enough.
    }

    throw new ApiError(res.status, message, details);
  }

  return res;
}

async function getJson<T>(
  path: string,
  schema: z.ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  const res = await send(path, init);
  return schema.parse(await res.json());
}

function withBody(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export function listIssues(): Promise<Issue[]> {
  return getJson("/issues", z.array(issueSchema));
}

export type SearchParams = {
  q?: string;
  status?: Status;
  priority?: Issue["priority"];
  sort?: "createdOn" | "-createdOn";
  page?: number;
  limit?: number;
};

export function searchIssues(params: SearchParams): Promise<Issue[]> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const text = query.toString();
  return getJson(text ? `/issues?${text}` : "/issues", z.array(issueSchema));
}

export function getIssue(id: string): Promise<Issue> {
  return getJson(`/issues/${encodeURIComponent(id)}`, issueSchema);
}

export async function suggestIssueTitle(id: string): Promise<TitleSuggestion> {
  const result = await getJson(
    `/issues/${encodeURIComponent(id)}/title-suggestion`,
    z.object({ suggestion: titleSuggestionSchema }),
    withBody("POST", {}),
  );
  return result.suggestion;
}

export function createIssue(draft: IssueDraft): Promise<Issue> {
  return getJson("/issues", issueSchema, withBody("POST", draft));
}

export function listManagedUsers(page: number): Promise<{ users: ManagedUser[]; hasNext: boolean }> {
  return getJson(`/users?page=${page}`, z.object({ users: z.array(managedUserSchema), hasNext: z.boolean() }));
}

export function listAssignableUsers(page: number) {
  return getJson(`/users/assignable?page=${page}`, z.object({
    users: z.array(z.object({ id: z.string(), name: z.string(), role: z.string() })),
    hasNext: z.boolean(),
  }));
}

export function assignIssue(id: string, userId: string, fullName: string): Promise<Issue> {
  return getJson(`/issues/${encodeURIComponent(id)}/assign`, issueSchema, withBody("PATCH", { userId, fullName }));
}

export function classifyIssue(id: string, classification: string): Promise<Issue> {
  return getJson(`/issues/${encodeURIComponent(id)}/classify`, issueSchema, withBody("PATCH", { classification: classificationSchema.parse(classification) }));
}

export function markIssueFixed(id: string, fixedOnVersion: string): Promise<Issue> {
  return getJson(`/issues/${encodeURIComponent(id)}/fixed`, issueSchema, withBody("PATCH", { fixedOnVersion }));
}

export function logIssueTime(id: string, hoursWorked: number): Promise<Issue> {
  return getJson(`/issues/${encodeURIComponent(id)}/time-log`, issueSchema, withBody("POST", { hoursWorked }));
}

export function addTestCase(id: string): Promise<Issue> {
  return getJson(`/issues/${encodeURIComponent(id)}/test-cases`, issueSchema, withBody("POST", {}));
}

export function setTestCaseResult(id: string, testCaseId: string, passed: boolean): Promise<Issue> {
  return getJson(`/issues/${encodeURIComponent(id)}/test-cases/${encodeURIComponent(testCaseId)}`, issueSchema, withBody("PATCH", { passed }));
}

export async function setUserRole(id: string, role: AccountRole): Promise<void> {
  await send(`/users/${encodeURIComponent(id)}/role`, withBody("PATCH", { role }));
}

export function updateIssue(
  id: string,
  changes: Partial<IssueDraft>,
): Promise<Issue> {
  return getJson(
    `/issues/${encodeURIComponent(id)}`,
    issueSchema,
    withBody("PATCH", changes),
  );
}

export function setStatus(id: string, status: Status): Promise<Issue> {
  return getJson(
    `/issues/${encodeURIComponent(id)}/status`,
    issueSchema,
    withBody("PATCH", { status: statusSchema.parse(status) }),
  );
}

export async function deleteIssue(id: string): Promise<void> {
  await send(`/issues/${encodeURIComponent(id)}`, { method: "DELETE" });
}

const workloadIssueSchema = z.object({
  _id: z.string(),
  title: z.string(),
  status: statusSchema,
  assignedTo: z.object({ userId: z.string(), fullName: z.string() }).optional(),
  storyPoints: storyPointsSchema.optional(),
});

export type WorkloadIssue = z.infer<typeof workloadIssueSchema>;
export type WorkloadSummary = z.infer<typeof workloadSummarySchema>;

export function getWorkload(): Promise<WorkloadSummary[]> {
  return getJson("/api/workload", z.array(workloadSummarySchema));
}

export function getWorkloadIssues(page: number): Promise<{ issues: WorkloadIssue[]; hasNext: boolean }> {
  return getJson(`/api/workload/issues?page=${page}`, z.object({ issues: z.array(workloadIssueSchema), hasNext: z.boolean() }));
}

export async function setStoryPoints(id: string, storyPoints: number): Promise<void> {
  await send(`/api/workload/issues/${encodeURIComponent(id)}/estimate`, withBody("PUT", { storyPoints: storyPointsSchema.parse(storyPoints) }));
}

export async function clearStoryPoints(id: string): Promise<void> {
  await send(`/api/workload/issues/${encodeURIComponent(id)}/estimate`, { method: "DELETE" });
}
