import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { authClient } from "../lib/authClient";
import { installFakeApi, makeIssue } from "./fakeApi";
import { renderAppAt, signedInAs, signedOut } from "./authHelpers";

vi.mock("../lib/authClient", () => ({
  authClient: {
    useSession: vi.fn(() => ({ data: null, isPending: false })),
    signOut: vi.fn(async () => ({ data: { success: true }, error: null })),
    signIn: { email: vi.fn(), social: vi.fn() },
  },
}));

beforeEach(() => {
  vi.mocked(authClient.signOut).mockClear();
});

describe("Dashboard", () => {
  it("loads up to 50 issues and links the status and priority counts to search", async () => {
    const { seen } = installFakeApi();
    renderAppAt("/dashboard", signedInAs(undefined));

    expect(await screen.findByRole("heading", { level: 2, name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByText("Counted from 4 issues.")).toBeInTheDocument();
    expect(seen).toContainEqual({ method: "GET", url: "/issues?limit=50", body: undefined });

    const statuses = within(screen.getByRole("list", { name: "Issues by status" }));
    expect(statuses.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Open: 2", "/search?status=open"],
      ["In progress: 1", "/search?status=in-progress"],
      ["Closed: 1", "/search?status=closed"],
    ]);

    const priorities = within(screen.getByRole("list", { name: "Issues by priority" }));
    expect(priorities.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["High priority: 1", "/search?priority=high"],
      ["Medium priority: 1", "/search?priority=medium"],
      ["Low priority: 2", "/search?priority=low"],
    ]);

    expect(screen.getByRole("navigation").querySelector('a[href="/dashboard"]')).toHaveTextContent("Dashboard");
  });

  it("shows the cap notice only when 50 issues are returned", async () => {
    installFakeApi(Array.from({ length: 50 }, (_, index) => makeIssue(index + 1)));
    renderAppAt("/dashboard", signedInAs("developer"));
    expect(await screen.findByText("There may be more than 50 issues.")).toBeInTheDocument();
  });

  it("shows an empty state without count lists when there are no issues", async () => {
    installFakeApi([]);
    renderAppAt("/dashboard", signedInAs("developer"));
    expect(await screen.findByText("No issues yet.")).toBeInTheDocument();
    expect(screen.queryByText(/Counted from/)).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Issues by status" })).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Issues by priority" })).not.toBeInTheDocument();
  });

  it("shows API failures and signs out when the API returns 401", async () => {
    installFakeApi(undefined, { failures: { "GET /issues?limit=50": 403 } });
    renderAppAt("/dashboard", signedInAs("developer"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Your role may not do that");

    installFakeApi(undefined, { failures: { "GET /issues?limit=50": 401 } });
    renderAppAt("/dashboard", signedInAs("developer"));
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(authClient.signOut).toHaveBeenCalledOnce();
  });

  it("does not fetch issues for signed-out visitors", async () => {
    const { fetchMock } = installFakeApi();
    renderAppAt("/dashboard", signedOut);
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
