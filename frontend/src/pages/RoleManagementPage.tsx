import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { ApiError, accountRoleSchema, listManagedUsers, setUserRole, type AccountRole, type ManagedUser } from "../api";
import { useExpiredSession } from "../auth/useExpiredSession";

const roleOptions: { value: AccountRole; label: string }[] = [
  { value: "user", label: "No team role" },
  { value: "developer", label: "Developer" },
  { value: "businessAnalyst", label: "Business Analyst" },
  { value: "qualityAnalyst", label: "Quality Analyst" },
  { value: "productManager", label: "Product Manager" },
  { value: "technicalManager", label: "Technical Manager" },
];

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; users: ManagedUser[]; hasNext: boolean };

function RoleEditor({ user, isSelf, saving, onSave }: {
  user: ManagedUser;
  isSelf: boolean;
  saving: boolean;
  onSave: (id: string, role: AccountRole) => void;
}) {
  const [role, setRole] = useState(user.role);
  const parsedRole = accountRoleSchema.safeParse(role);
  return (
    <li className="rounded-xl border bg-card p-5">
      <p className="font-semibold">{user.name}{isSelf ? " (you)" : ""}</p>
      <p className="break-all text-sm text-muted-foreground">{user.email}</p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm" htmlFor={`role-${user.id}`}>
          Role for {user.name}
          <NativeSelect id={`role-${user.id}`} value={role} disabled={isSelf || saving}
            onChange={(event) => setRole(event.target.value)}>
            {!parsedRole.success && <NativeSelectOption value={role}>Unrecognized role: {role}</NativeSelectOption>}
            {roleOptions.map((option) => (
              <NativeSelectOption key={option.value} value={option.value}>{option.label}</NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <Button type="button" disabled={isSelf || saving || !parsedRole.success || role === user.role}
          onClick={() => { if (parsedRole.success) onSave(user.id, parsedRole.data); }}>
          Save role
        </Button>
      </div>
      {isSelf && <p className="mt-2 text-sm text-muted-foreground">You cannot change your own role.</p>}
    </li>
  );
}

export function RoleManagementPage({ currentUserId }: { currentUserId: string }) {
  const onUnauthorized = useExpiredSession();
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const describeError = useCallback(async (cause: unknown) => {
    if (cause instanceof ApiError && cause.status === 401) {
      try {
        await onUnauthorized();
        return "Your session expired. Signing out.";
      } catch (signOutError) {
        return signOutError instanceof Error ? signOutError.message : "Could not clear the expired session.";
      }
    }
    return cause instanceof Error ? cause.message : "Could not reach the server.";
  }, [onUnauthorized]);

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });
    listManagedUsers(page).then(
      (result) => { if (active) setState({ kind: "loaded", ...result }); },
      async (cause: unknown) => {
        const text = await describeError(cause);
        if (active) setState({ kind: "error", message: text });
      },
    );
    return () => { active = false; };
  }, [page, revision, describeError]);

  async function save(id: string, role: AccountRole) {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await setUserRole(id, role);
      setMessage("Role saved. The user may need to sign out and back in.");
      setRevision((value) => value + 1);
    } catch (cause) {
      setError(await describeError(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-foreground">Team access</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Role management</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Assign or remove a team role. Some actions on existing issues may still be allowed based on ownership or assignment.
        </p>
      </div>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      {state.kind === "loading" && <p role="status">Loading users...</p>}
      {state.kind === "error" && <p role="alert">{state.message}</p>}
      {state.kind === "loaded" && (
        <>
          {state.users.length === 0 ? <p>No users on this page.</p> : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {state.users.map((user) => (
                <RoleEditor key={`${user.id}-${user.role}`} user={user} isSelf={user.id === currentUserId}
                  saving={saving} onSave={(id, role) => void save(id, role)} />
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" disabled={page === 1 || saving} onClick={() => setPage((value) => value - 1)}>Previous</Button>
            <span>Page {page}</span>
            <Button type="button" variant="outline" disabled={!state.hasNext || saving} onClick={() => setPage((value) => value + 1)}>Next</Button>
          </div>
        </>
      )}
    </section>
  );
}
