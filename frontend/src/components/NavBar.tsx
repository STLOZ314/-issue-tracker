import { useState } from "react";
import { NavLink } from "react-router";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "../auth/AuthContext";
import { hasRole } from "../auth/permissions";
import { useExpiredSession } from "../auth/useExpiredSession";

function linkClass({ isActive }: { isActive: boolean }) {
  return cn(
    "rounded-md px-2 py-1 text-sm",
    isActive ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground",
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
    <nav aria-label="Main" className="flex min-w-0 flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
      {auth.status === "signed-in" && (
        <>
          <NavLink to="/" end className={linkClass}>Issues</NavLink>
          <NavLink to="/search" className={linkClass}>Search</NavLink>
          <NavLink to="/board" className={linkClass}>Board</NavLink>
          <NavLink to="/dashboard" className={linkClass}>Dashboard</NavLink>
          <NavLink to="/workload" className={linkClass}>Workload</NavLink>
          <span className="break-all px-2 text-sm text-muted-foreground">
            {auth.user.name}
            {hasRole(auth.user.role) ? ` (${auth.user.role})` : " (no role yet)"}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={handleSignOut}>
            Sign out
          </Button>
        </>
      )}
      {auth.status === "signed-out" && (
        <NavLink to="/sign-in" className={linkClass}>Sign in</NavLink>
      )}
      {error && <p role="alert">{error}</p>}
    </nav>
  );
}
