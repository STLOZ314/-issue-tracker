import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError, getIssue, updateIssue, type IssueDraft } from "../api";
import { useExpiredSession } from "../auth/useExpiredSession";
import { useAuth } from "../auth/AuthContext";
import { can } from "../auth/permissions";
import { AddIssueForm } from "../components/AddIssueForm";
import { IssueActions } from "../components/IssueActions";
import type { Issue } from "../types";

type EditState =
  | { kind: "loading"; id: string }
  | { kind: "error"; id: string; message: string }
  | { kind: "loaded"; id: string; issue: Issue };

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof TypeError) return "Could not reach the server";
  return error instanceof Error ? error.message : "Something went wrong";
}

export function IssueEditPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const handleExpired = useExpiredSession();
  const auth = useAuth();
  const [state, setState] = useState<EditState>({ kind: "loading", id: "" });

  useEffect(() => {
    let active = true;
    getIssue(id).then(
      (issue) => {
        if (active) setState({ kind: "loaded", id, issue });
      },
      async (error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          try {
            await handleExpired();
          } catch (signOutError) {
            if (active) setState({ kind: "error", id, message: errorMessage(signOutError) });
          }
          return;
        }
        setState({ kind: "error", id, message: errorMessage(error) });
      },
    );
    return () => {
      active = false;
    };
  }, [id, handleExpired]);

  if (state.kind === "loading" || state.id !== id) {
    return <p role="status">Loading issue...</p>;
  }

  if (state.kind === "error") {
    return (
      <section className="flex flex-col gap-4">
        <p role="alert">{state.message}</p>
        <Link to="/">Back to all issues</Link>
      </section>
    );
  }

  const { issue } = state;
  const initial: IssueDraft = {
    title: issue.title,
    description: issue.description,
    stepsToReproduce: issue.stepsToReproduce,
    priority: issue.priority,
  };

  async function saveIssue(draft: IssueDraft) {
    try {
      await updateIssue(issue._id, draft);
      navigate("/");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await handleExpired();
      }
      throw error;
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-3xl font-semibold tracking-tight">Edit issue</h2>
      <Link to="/" className="text-sm font-medium text-primary underline-offset-4 hover:underline">Back to all issues</Link>
      {auth.status === "signed-in" && issue.author.userId !== auth.user.id && (
        <p className="text-sm text-muted-foreground">Only the person who reported this issue can save changes to its details.</p>
      )}
      <AddIssueForm
        key={issue._id}
        initial={initial}
        onAdd={saveIssue}
        submitLabel="Save changes"
        clearOnSuccess={false}
        titleRewriter={can(auth.status === "signed-in" ? auth.user.role : undefined, "ai:rewriteTitle")
          ? { issueId: issue._id, onUnauthorized: handleExpired }
          : undefined}
      />
      {auth.status === "signed-in" && (
        <IssueActions
          key={`actions-${issue._id}`}
          issue={issue}
          user={auth.user}
          onChange={(updated) => setState({ kind: "loaded", id, issue: updated })}
          onDeleted={() => navigate("/")}
          onUnauthorized={handleExpired}
        />
      )}
    </section>
  );
}
