import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, clearStoryPoints, getWorkload, getWorkloadIssues, setStoryPoints, type WorkloadIssue, type WorkloadSummary } from "../api";
import { useAuth } from "../auth/AuthContext";
import { can } from "../auth/permissions";
import { useExpiredSession } from "../auth/useExpiredSession";

type Data = { summary: WorkloadSummary[]; issues: WorkloadIssue[]; hasNext: boolean };
type LoadState = { kind: "loading" } | { kind: "error"; message: string } | { kind: "loaded"; data: Data };

function message(error: unknown): string {
  return error instanceof ApiError ? error.message : "Could not reach the server.";
}

function EstimateEditor({ issue, disabled, onSave, onClear }: {
  issue: WorkloadIssue;
  disabled: boolean;
  onSave: (id: string, points: number) => void;
  onClear: (id: string) => void;
}) {
  const [value, setValue] = useState(issue.storyPoints?.toString() ?? "");
  const [error, setError] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const points = Number(value);
    if (value.trim() === "" || !Number.isInteger(points) || points < 0 || points > 100) {
      setError("Enter a whole number from 0 to 100.");
      return;
    }
    setError(null);
    onSave(issue._id, points);
  }

  return (
    <li className="rounded-md border p-3">
      <p className="font-medium">{issue.title}</p>
      <p className="text-sm text-muted-foreground">{issue.status} · {issue.assignedTo?.fullName ?? "Unassigned"}</p>
      <p className="text-sm">Current estimate: {issue.storyPoints ?? "Not estimated"}</p>
      <form onSubmit={submit} className="mt-2 flex flex-wrap items-end gap-2">
        <label className="text-sm" htmlFor={`points-${issue._id}`}>Story points
          <Input id={`points-${issue._id}`} type="number" min="0" max="100" step="1" value={value}
            onChange={(event) => setValue(event.target.value)} disabled={disabled} />
        </label>
        <Button type="submit" disabled={disabled}>Save estimate</Button>
        {issue.storyPoints !== undefined && (
          <Button type="button" variant="outline" disabled={disabled} onClick={() => onClear(issue._id)}>Clear estimate</Button>
        )}
      </form>
      {error && <p role="alert">{error}</p>}
    </li>
  );
}

export function WorkloadPage() {
  const auth = useAuth();
  const canEstimate = can(auth.status === "signed-in" ? auth.user.role : undefined, "workload:estimate");
  const onUnauthorized = useExpiredSession();
  const [page, setPage] = useState(1);
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [saving, setSaving] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  const handleError = useCallback(async (error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      try {
        await onUnauthorized();
        return "Your session expired. Signing out.";
      } catch (signOutError) {
        return signOutError instanceof Error ? signOutError.message : "Could not clear the expired session.";
      }
    }
    return message(error);
  }, [onUnauthorized]);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    const issuesPromise = canEstimate ? getWorkloadIssues(page) : Promise.resolve({ issues: [], hasNext: false });
    Promise.all([getWorkload(), issuesPromise]).then(
      ([summary, result]) => {
        if (active) setState({ kind: "loaded", data: { summary, ...result } });
      },
      async (error: unknown) => {
        const errorMessage = await handleError(error);
        if (active) setState({ kind: "error", message: errorMessage });
      },
    );
    return () => { active = false; };
  }, [page, revision, canEstimate, handleError]);

  async function changeEstimate(action: () => Promise<void>) {
    setSaving(true);
    setActionError(null);
    setActionMessage(null);
    try {
      await action();
      setActionMessage("Estimate saved. Refreshing workload.");
      setRevision((value) => value + 1);
    } catch (error) {
      setActionError(await handleError(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-foreground">Make space for progress</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Workload</h2>
      </div>
      <p>Story points for open and in-progress issues. Unestimated issues count as zero.</p>
      {actionMessage && <p role="status">{actionMessage}</p>}
      {actionError && <p role="alert">{actionError}</p>}
      {state.kind === "loading" && <p role="status">Loading workload...</p>}
      {state.kind === "error" && <p role="alert">{state.message}</p>}
      {state.kind === "loaded" && (
        <>
          {state.data.summary.length === 0 ? <p>No open or in-progress issues.</p> : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {state.data.summary.map((group) => (
                <li key={group.userId === null ? "unassigned" : `user-${group.userId}`} className="rounded-xl border bg-card p-5 shadow-sm">
                  <h3 className="font-medium">{group.name}</h3>
                  <p>{group.points} points · {group.estimatedCount} of {group.issueCount} estimated</p>
                </li>
              ))}
            </ul>
          )}
          {canEstimate && (
            <section className="flex flex-col gap-3">
              <h3 className="font-semibold">Manage estimates</h3>
              {state.data.issues.length === 0 ? <p>No issues on this page.</p> : (
                <ul className="flex flex-col gap-3">
                  {state.data.issues.map((issue) => (
                    <EstimateEditor key={`${issue._id}-${issue.storyPoints ?? "none"}`} issue={issue} disabled={saving}
                      onSave={(id, points) => void changeEstimate(() => setStoryPoints(id, points))}
                      onClear={(id) => void changeEstimate(() => clearStoryPoints(id))} />
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" disabled={page === 1 || saving} onClick={() => setPage((value) => value - 1)}>Previous</Button>
                <span>Page {page}</span>
                <Button type="button" variant="outline" disabled={!state.data.hasNext || saving} onClick={() => setPage((value) => value + 1)}>Next</Button>
              </div>
            </section>
          )}
        </>
      )}
    </section>
  );
}
