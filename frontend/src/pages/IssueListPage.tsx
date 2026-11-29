import { useEffect, useState } from "react";
import {
  ApiError,
  createIssue,
  deleteIssue,
  listIssues,
  setStatus,
  type IssueDraft,
} from "../api";
import { AddIssueForm } from "../components/AddIssueForm";
import { IssueList } from "../components/IssueList";
import { notify } from "../lib/notify";
import type { Issue, Status } from "../types";

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; issues: Issue[] };

type IssueListPageProps = {
  onSelect?: (id: string) => void;
  onUnauthorized?: () => void | Promise<void>;
  canCreate?: boolean;
  canChangeStatus?: boolean;
  canDelete?: boolean;
};

const alertClass =
  "rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive";

function messageFor(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "Could not reach the server";
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Could not clear the expired session";
}

export function IssueListPage({
  onSelect,
  onUnauthorized,
  canCreate = true,
  canChangeStatus = true,
  canDelete = true,
}: IssueListPageProps) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const issues = await listIssues();
        if (!ignore) setState({ kind: "loaded", issues });
      } catch (error) {
        if (ignore) return;
        if (error instanceof ApiError && error.status === 401 && onUnauthorized) {
          try {
            await onUnauthorized();
            return;
          } catch (signOutError) {
            if (!ignore) setState({ kind: "error", message: errorMessage(signOutError) });
            return;
          }
        }
        setState({ kind: "error", message: messageFor(error) });
      }
    };

    void load();
    return () => {
      ignore = true;
    };
  }, [onUnauthorized]);

  function replaceIssues(change: (issues: Issue[]) => Issue[]) {
    setState((current) =>
      current.kind === "loaded"
        ? { kind: "loaded", issues: change(current.issues) }
        : current,
    );
  }

  async function handleAdd(draft: IssueDraft) {
    try {
      const created = await createIssue(draft);
      replaceIssues((issues) => [...issues, created]);
      notify("Issue added");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && onUnauthorized) {
        await onUnauthorized();
      }
      throw error;
    }
  }

  async function handleStatusChange(id: string, status: Status) {
    setActionError(null);
    try {
      const updated = await setStatus(id, status);
      replaceIssues((issues) =>
        issues.map((issue) => (issue._id === id ? updated : issue)),
      );
      notify("Status updated");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && onUnauthorized) {
        try {
          await onUnauthorized();
        } catch (signOutError) {
          setActionError(errorMessage(signOutError));
        }
        return;
      }
      setActionError(messageFor(error));
    }
  }

  async function handleDelete(id: string) {
    setActionError(null);
    try {
      await deleteIssue(id);
      replaceIssues((issues) => issues.filter((issue) => issue._id !== id));
      notify("Issue deleted");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && onUnauthorized) {
        try {
          await onUnauthorized();
        } catch (signOutError) {
          setActionError(errorMessage(signOutError));
        }
        return;
      }
      setActionError(messageFor(error));
    }
  }

  if (state.kind === "loading") {
    return <p role="status" className="text-sm text-muted-foreground">Loading issues...</p>;
  }

  if (state.kind === "error") {
    return <p role="alert" className={alertClass}>{state.message}</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      {canCreate && <AddIssueForm onAdd={handleAdd} />}
      {actionError && <p role="alert" className={alertClass}>{actionError}</p>}
      {state.issues.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {canCreate ? "No issues yet. Add the first one." : "No issues yet."}
        </p>
      ) : (
        <IssueList
          issues={state.issues}
          onSelect={onSelect}
          onStatusChange={canChangeStatus ? handleStatusChange : undefined}
          onDelete={canDelete ? handleDelete : undefined}
        />
      )}
    </div>
  );
}
