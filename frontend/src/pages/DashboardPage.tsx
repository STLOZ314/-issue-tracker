import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ApiError, searchIssues } from "../api";
import type { Issue, Priority, Status } from "../types";

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; issues: Issue[] };

type DashboardPageProps = {
  onUnauthorized?: () => void | Promise<void>;
};

const statusItems: { value: Status; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "in-progress", label: "In progress" },
  { value: "closed", label: "Closed" },
];

const priorityItems: { value: Priority; label: string }[] = [
  { value: "high", label: "High priority" },
  { value: "medium", label: "Medium priority" },
  { value: "low", label: "Low priority" },
];

function messageFor(error: unknown): string {
  return error instanceof ApiError ? error.message : "Could not reach the server";
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Could not clear the expired session";
}

function countIssues<T extends string>(
  issues: Issue[],
  value: T,
  field: "status" | "priority",
): number {
  return issues.filter((issue) => issue[field] === value).length;
}

export function DashboardPage({ onUnauthorized }: DashboardPageProps) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const issues = await searchIssues({ limit: 50 });
        if (!ignore) setState({ kind: "loaded", issues });
      } catch (error) {
        if (ignore) return;
        if (error instanceof ApiError && error.status === 401 && onUnauthorized) {
          try {
            await onUnauthorized();
          } catch (signOutError) {
            if (!ignore) setState({ kind: "error", message: errorMessage(signOutError) });
          }
          return;
        }
        setState({ kind: "error", message: messageFor(error) });
      }
    };

    void load();
    return () => {
      ignore = true;
    };
  }, [onUnauthorized]);

  if (state.kind === "loading") {
    return <p role="status" className="text-sm text-muted-foreground">Loading issues...</p>;
  }

  if (state.kind === "error") {
    return (
      <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
        {state.message}
      </p>
    );
  }

  if (state.issues.length === 0) {
    return (
      <section className="flex flex-col gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-foreground">The big picture</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">Dashboard</h2>
        </div>
        <p className="text-sm text-muted-foreground">No issues yet.</p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Dashboard</h2>
      <p className="text-sm text-muted-foreground">Counted from {state.issues.length} issues.</p>
      {state.issues.length === 50 && (
        <p className="text-sm text-muted-foreground">There may be more than 50 issues.</p>
      )}
      <ul aria-label="Issues by status" className="grid gap-3 sm:grid-cols-3">
        {statusItems.map(({ value, label }) => (
          <li key={value} className="rounded-xl border bg-card p-4 shadow-sm">
            <Link to={`/search?status=${value}`} className="font-medium text-primary underline-offset-4 hover:underline">
              {label}: {countIssues(state.issues, value, "status")}
            </Link>
          </li>
        ))}
      </ul>
      <ul aria-label="Issues by priority" className="grid gap-3 sm:grid-cols-3">
        {priorityItems.map(({ value, label }) => (
          <li key={value} className="rounded-xl border bg-card p-4 shadow-sm">
            <Link to={`/search?priority=${value}`} className="font-medium text-primary underline-offset-4 hover:underline">
              {label}: {countIssues(state.issues, value, "priority")}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
