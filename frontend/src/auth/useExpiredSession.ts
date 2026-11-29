import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "./AuthContext";
import { authClient } from "../lib/authClient";

export function useExpiredSession() {
  const navigate = useNavigate();
  const auth = useAuth();
  const [signOutRequested, setSignOutRequested] = useState(false);

  useEffect(() => {
    if (signOutRequested && auth.status === "signed-out") {
      navigate("/sign-in", { replace: true });
    }
  }, [auth.status, navigate, signOutRequested]);

  return useCallback(async () => {
    const { error } = await authClient.signOut();
    if (error) throw new Error(error.message ?? "Could not clear the expired session");
    // The client refreshes its session asynchronously after sign-out.
    setSignOutRequested(true);
  }, []);
}
