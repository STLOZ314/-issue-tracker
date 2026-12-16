import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import {
  addTestCase, ApiError, assignIssue, classifyIssue, deleteIssue,
  listAssignableUsers, logIssueTime, markIssueFixed, setStatus, setTestCaseResult,
} from "../api";
import { can } from "../auth/permissions";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { NativeSelect, NativeSelectOption } from "./ui/native-select";
import { classificationSchema, type Issue } from "../types";

type Props = {
  issue: Issue;
  user: { id: string; role?: string };
  onChange: (issue: Issue) => void;
  onDeleted: () => void;
  onUnauthorized: () => Promise<void>;
};

type AssignableUsers = Awaited<ReturnType<typeof listAssignableUsers>>;

export function IssueActions({ issue, user, onChange, onDeleted, onUnauthorized }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [hours, setHours] = useState("");
  const [version, setVersion] = useState("");
  const [classification, setClassification] = useState(issue.classification ?? "unclassified");
  const [users, setUsers] = useState<AssignableUsers | null>(null);
  const [page, setPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState("");
  const [confirming, setConfirming] = useState(false);
  const assigned = issue.assignedTo?.userId === user.id;
  const mayAssign = can(user.role, "issue:assign");

  async function run(action: () => Promise<void>, success?: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await action();
      if (success) setMessage(success);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        try {
          await onUnauthorized();
        } catch (signOutError) {
          setError(signOutError instanceof Error ? signOutError.message : "Could not clear the expired session.");
        }
      } else {
        setError(caught instanceof Error ? caught.message : "Could not complete the action.");
      }
    } finally {
      setBusy(false);
    }
  }

  function update(action: () => Promise<Issue>, success: string) {
    void run(async () => onChange(await action()), success);
  }

  function loadUsers(nextPage: number) {
    void run(async () => {
      const result = await listAssignableUsers(nextPage);
      setUsers(result);
      setPage(nextPage);
      setSelectedUser("");
    });
  }

  function submitHours(event: FormEvent) {
    event.preventDefault();
    const value = Number(hours);
    if (!hours.trim() || !Number.isFinite(value) || value <= 0) {
      setError("Enter a number of hours greater than zero.");
      return;
    }
    update(() => logIssueTime(issue._id, value), "Time logged.");
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-5" aria-labelledby="issue-actions">
      <h3 id="issue-actions" className="text-xl font-semibold">Issue actions</h3>
      <p>Assigned to: {issue.assignedTo?.fullName ?? "Unassigned"}</p>
      <p>Classification: {issue.classification ?? "unclassified"}</p>
      {issue.fixed && <p>Fixed in version {issue.fixed.fixedOnVersion}</p>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}

      {mayAssign && (
        <div className="flex flex-wrap items-end gap-2">
          {!users ? (
            <Button type="button" disabled={busy} onClick={() => loadUsers(1)}>Choose assignee</Button>
          ) : (
            <>
              <label>Assign to
                <NativeSelect value={selectedUser} disabled={busy} onChange={(event) => setSelectedUser(event.target.value)}>
                  <NativeSelectOption value="">Select a team member</NativeSelectOption>
                  {users.users.map((person) => (
                    <NativeSelectOption key={person.id} value={person.id}>{person.name} ({person.role})</NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
              <Button type="button" disabled={busy || !selectedUser} onClick={() => {
                const person = users.users.find((item) => item.id === selectedUser);
                if (person) update(() => assignIssue(issue._id, person.id, person.name), "Issue assigned.");
              }}>Assign issue</Button>
              <Button type="button" variant="outline" disabled={busy || page === 1} onClick={() => loadUsers(page - 1)}>Previous users</Button>
              <span>Page {page}</span>
              <Button type="button" variant="outline" disabled={busy || !users.hasNext} onClick={() => loadUsers(page + 1)}>Next users</Button>
            </>
          )}
        </div>
      )}

      {can(user.role, "issue:classify") && (
        <div className="flex flex-wrap items-end gap-2">
          <label>Set classification
            <NativeSelect value={classification} disabled={busy} onChange={(event) => {
              const parsed = classificationSchema.safeParse(event.target.value);
              if (parsed.success) setClassification(parsed.data);
            }}>
              {classificationSchema.options.map((value) => <NativeSelectOption key={value} value={value}>{value}</NativeSelectOption>)}
            </NativeSelect>
          </label>
          <Button type="button" disabled={busy} onClick={() => update(() => classifyIssue(issue._id, classification), "Classification saved.")}>Save classification</Button>
        </div>
      )}

      {assigned && can(user.role, "timeLog:create") && (
        <form onSubmit={submitHours} className="flex flex-wrap items-end gap-2">
          <label>Hours worked<Input type="number" min="0.01" step="any" required value={hours} onChange={(event) => setHours(event.target.value)} /></label>
          <Button type="submit" disabled={busy}>Log time</Button>
          <span>Total logged: {(issue.timeLog ?? []).reduce((total, entry) => total + entry.hoursWorked, 0)} hours</span>
        </form>
      )}
      {assigned && can(user.role, "issue:markFixed") && (
        <form onSubmit={(event) => { event.preventDefault(); update(() => markIssueFixed(issue._id, version), "Issue marked fixed."); }} className="flex flex-wrap items-end gap-2">
          <label>Fixed in version<Input required pattern="\d+\.\d+\.\d+" placeholder="1.0.0" value={version} onChange={(event) => setVersion(event.target.value)} /></label>
          <Button type="submit" disabled={busy}>Mark fixed</Button>
        </form>
      )}
      {assigned && can(user.role, "testCase:create") && (
        <div className="flex flex-col items-start gap-2">
          <h4 className="font-semibold">Test cases</h4>
          <Button type="button" disabled={busy} onClick={() => update(() => addTestCase(issue._id), "Test case added.")}>Add test case</Button>
          {(issue.testCases ?? []).map((testCase, index) => (
            <div key={testCase._id} className="flex flex-wrap items-center gap-2">
              <span>Test case {index + 1}: {testCase.passed ? "Passed" : "Not passed"}</span>
              <Button type="button" variant="outline" disabled={busy} onClick={() => update(() => setTestCaseResult(issue._id, testCase._id, !testCase.passed), "Test result saved.")}>
                {testCase.passed ? "Mark not passed" : "Mark passed"}
              </Button>
            </div>
          ))}
        </div>
      )}
      {can(user.role, "issue:close") && issue.status !== "closed" && (
        <div><Button type="button" disabled={busy} onClick={() => update(() => setStatus(issue._id, "closed"), "Issue closed.")}>Close issue</Button></div>
      )}
      {can(user.role, "issue:delete") && (
        <div className="flex items-center gap-2">
          {!confirming ? <Button type="button" variant="destructive" onClick={() => setConfirming(true)}>Delete issue</Button> : (
            <>
              <span>Delete this issue?</span>
              <Button type="button" variant="destructive" disabled={busy} onClick={() => void run(async () => { await deleteIssue(issue._id); onDeleted(); })}>Yes, delete</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirming(false)}>Cancel</Button>
            </>
          )}
        </div>
      )}
      {can(user.role, "workload:estimate") && <Link className="text-primary underline" to="/workload">Manage story points on Workload</Link>}
    </section>
  );
}
