import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "../auth/AuthContext";
import { RequireAuth } from "../auth/RequireAuth";
import { NavBar } from "../components/NavBar";

const signOut = vi.hoisted(() => vi.fn());
vi.mock("../lib/authClient", () => ({ authClient: { signOut } }));

function SignInDestination() {
  const location = useLocation();
  return <p>Sign-in destination: {location.state?.from}</p>;
}

function renderApp(auth: AuthState, path = "/edit/abc") {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[path]}>
        <NavBar />
        <Routes>
          <Route path="/sign-in" element={<SignInDestination />} />
          <Route element={<RequireAuth />}>
            <Route path="/edit/abc" element={<p>Protected issue</p>} />
            <Route path="/search" element={<p>Protected search</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe("Authentication routes", () => {
  beforeEach(() => vi.resetAllMocks());

  it("waits while checking the session", () => {
    renderApp({ status: "loading" });
    expect(screen.getByRole("status")).toHaveTextContent("Checking your sign-in");
    expect(screen.queryByText("Protected issue")).not.toBeInTheDocument();
  });

  it("redirects signed-out users and remembers their destination", () => {
    renderApp({ status: "signed-out" });
    expect(screen.getByText("Sign-in destination: /edit/abc")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });

  it("preserves search filters in a signed-out user's destination", () => {
    renderApp({ status: "signed-out" }, "/search?q=login&status=open#results");
    expect(screen.getByText("Sign-in destination: /search?q=login&status=open#results")).toBeInTheDocument();
  });

  it("shows protected content and the user's role", () => {
    renderApp({
      status: "signed-in",
      user: { id: "1", name: "Eve", email: "eve@example.com", role: "developer" },
    });
    expect(screen.getByText("Protected issue")).toBeInTheDocument();
    expect(screen.getByText("Eve (developer)")).toBeInTheDocument();
  });

  it("shows a sign-out error and stays on the page", async () => {
    signOut.mockResolvedValue({ error: { message: "Sign-out failed" } });
    renderApp({
      status: "signed-in",
      user: { id: "1", name: "Eve", email: "eve@example.com", role: "user" },
    });
    expect(screen.getByText("Eve (no role yet)")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Sign-out failed");
    expect(screen.getByText("Protected issue")).toBeInTheDocument();
  });

  it("waits for the session to become signed out before navigating", async () => {
    signOut.mockResolvedValue({ error: null });
    renderApp({
      status: "signed-in",
      user: { id: "1", name: "Eve", email: "eve@example.com", role: "developer" },
    });
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(signOut).toHaveBeenCalledOnce());
    expect(screen.getByText("Protected issue")).toBeInTheDocument();
    expect(screen.queryByText(/Sign-in destination/)).not.toBeInTheDocument();
  });
});
