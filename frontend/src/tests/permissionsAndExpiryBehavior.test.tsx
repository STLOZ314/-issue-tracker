import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactNode } from "react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "../auth/AuthContext";
import { can, hasRole } from "../auth/permissions";
import { IssueEditPage } from "../pages/IssueEditPage";
import { IssueListPage } from "../pages/IssueListPage";
import { installFakeApi } from "./fakeApi";

const signOut = vi.hoisted(() => vi.fn());
vi.mock("../lib/authClient", () => ({ authClient: { signOut } }));

function SessionThatSignsOut({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({
    status: "signed-in",
    user: { id: "1", name: "Eve", email: "eve@example.com" },
  });
  signOut.mockImplementation(async () => {
    setAuth({ status: "signed-out" });
    return { error: null };
  });
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

describe("Role permissions", () => {
  it("uses the API chart and rejects unrecognized or malformed permissions", () => {
    expect(can("technicalManager", "issue:delete")).toBe(true);
    expect(can("developer", "issue:delete")).toBe(false);
    expect(can("developer", "issue:create")).toBe(true);
    expect(can("developer", "issue:teleport")).toBe(false);
    expect(can("developer", "issue:create:extra")).toBe(false);
    expect(can("developer", "__proto__:create")).toBe(false);
    expect(hasRole("user")).toBe(false);
  });

  it("hides controls when the role does not permit them", async () => {
    installFakeApi();
    render(<IssueListPage canCreate={false} canChangeStatus={false} canDelete={false} />);
    expect(await screen.findByText("Showing 4 of 4 issues")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add issue" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Status")).not.toBeInTheDocument();
  });
});

describe("Expired sessions", () => {
  beforeEach(() => vi.resetAllMocks());

  it("handles a 401 when loading the issue list", async () => {
    installFakeApi(undefined, { failures: { "GET /issues": 401 } });
    const onUnauthorized = vi.fn().mockResolvedValue(undefined);
    render(<IssueListPage onUnauthorized={onUnauthorized} />);
    await waitFor(() => expect(onUnauthorized).toHaveBeenCalledOnce());
  });

  it("shows a 403 without treating it as an expired session", async () => {
    installFakeApi(undefined, { failures: { "GET /issues": 403 } });
    const onUnauthorized = vi.fn();
    render(<IssueListPage onUnauthorized={onUnauthorized} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Your role may not do that");
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("clears the session and redirects after a 401 loading an issue", async () => {
    installFakeApi(undefined, { failures: { "GET /issues/abc": 401 } });
    render(
      <SessionThatSignsOut>
        <MemoryRouter initialEntries={["/edit/abc"]}>
          <Routes>
            <Route path="/edit/:id" element={<IssueEditPage />} />
            <Route path="/sign-in" element={<p>Sign-in page</p>} />
          </Routes>
        </MemoryRouter>
      </SessionThatSignsOut>,
    );
    expect(await screen.findByText("Sign-in page")).toBeInTheDocument();
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("reports a failure to clear the session rather than redirecting", async () => {
    signOut.mockResolvedValue({ error: { message: "Sign-out unavailable" } });
    installFakeApi(undefined, { failures: { "GET /issues/abc": 401 } });
    render(
      <MemoryRouter initialEntries={["/edit/abc"]}>
        <Routes>
          <Route path="/edit/:id" element={<IssueEditPage />} />
          <Route path="/sign-in" element={<p>Sign-in page</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("Sign-out unavailable");
    expect(screen.queryByText("Sign-in page")).not.toBeInTheDocument();
  });

  it("handles a 401 during a status change", async () => {
    installFakeApi(undefined, { failures: { "PATCH /issues/000000000000000000000001/status": 401 } });
    const onUnauthorized = vi.fn().mockResolvedValue(undefined);
    render(<IssueListPage onUnauthorized={onUnauthorized} />);
    const statuses = await screen.findAllByLabelText("Status");
    await userEvent.selectOptions(statuses[0], "closed");
    await waitFor(() => expect(onUnauthorized).toHaveBeenCalledOnce());
  });
});
