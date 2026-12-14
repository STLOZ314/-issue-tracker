import { useState } from "react";
import { NavLink } from "react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "../auth/AuthContext";
import { can, hasRole } from "../auth/permissions";
import { useExpiredSession } from "../auth/useExpiredSession";

function linkClass({ isActive }: { isActive: boolean }) {
  return cn(
    "rounded-md px-3 py-2 text-sm transition-colors",
    isActive ? "bg-primary font-semibold text-primary-foreground" : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
  );
}

export function NavBar() {
  const auth = useAuth();
  const signOut = useExpiredSession();
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setError(null);
    try {
      await signOut();
    } catch (signOutError) {
      setError(signOutError instanceof Error ? signOutError.message : "Sign-out did not work");
    }
  }

  return (
    <nav aria-label="Main" className="flex min-w-0 flex-wrap items-center gap-1 py-3">
      {auth.status === "signed-in" && (
        <>
          <NavLink to="/" end className={linkClass}>Issues</NavLink>
          <NavLink to="/search" className={linkClass}>Search</NavLink>
          <NavLink to="/board" className={linkClass}>Board</NavLink>
          <NavLink to="/dashboard" className={linkClass}>Dashboard</NavLink>
          <NavLink to="/workload" className={linkClass}>Workload</NavLink>
          {can(auth.user.role, "user:set-role") && (
            <NavLink to="/roles" className={linkClass}>Role management</NavLink>
          )}
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:ml-auto">
            <span className="break-all px-2 text-sm text-muted-foreground">
              {auth.user.name}
              {hasRole(auth.user.role) ? ` (${auth.user.role})` : " (no role yet)"}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={handleSignOut}>
              Sign out
            </Button>
          </div>
        </>
      )}
      {auth.status === "signed-out" && (
        <>
          <NavLink to="/sign-in" className={linkClass}>Sign in</NavLink>
          <NavLink to="/sign-up" className={linkClass}>Create account</NavLink>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </nav>
  );
}
