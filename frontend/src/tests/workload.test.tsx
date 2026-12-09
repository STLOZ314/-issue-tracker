import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "../auth/AuthContext";
import { WorkloadPage } from "../pages/WorkloadPage";
import App from "../App";

vi.mock("../lib/authClient", () => ({
  authClient: { signOut: vi.fn(), signIn: { email: vi.fn(), social: vi.fn() } },
}));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const id = "64f0c0ffee0c0ffee0c0ff01";

function renderPage(role?: string) {
  const auth: AuthState = { status: "signed-in", user: { id: "u", name: "User", email: "u@example.test", role } };
  return render(<AuthContext.Provider value={auth}><MemoryRouter><WorkloadPage /></MemoryRouter></AuthContext.Provider>);
}

afterEach(() => vi.unstubAllGlobals());

describe("workload page", () => {
  it("protects the route and shows the active navigation link for signed-in users", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => json([]));
    vi.stubGlobal("fetch", fetchMock);
    const view = render(
      <AuthContext.Provider value={{ status: "signed-out" }}>
        <MemoryRouter initialEntries={["/workload"]}><App /></MemoryRouter>
      </AuthContext.Provider>,
    );
    expect(await screen.findByRole("heading", { name: /sign in/i })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    view.unmount();
    const auth: AuthState = { status: "signed-in", user: { id: "u", name: "User", email: "u@example.test" } };
    render(<AuthContext.Provider value={auth}><MemoryRouter initialEntries={["/workload"]}><App /></MemoryRouter></AuthContext.Provider>);
    expect(await screen.findByText("No open or in-progress issues.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Workload" })).toHaveAttribute("aria-current", "page");
  });

  it("shows loading, empty and failure states without estimate controls for a user without a role", async () => {
    let finish: (value: Response) => void = () => {};
    vi.stubGlobal("fetch", vi.fn().mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve; })));
    const view = renderPage();
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    finish(json([]));
    expect(await screen.findByText("No open or in-progress issues.")).toBeInTheDocument();
    expect(screen.queryByText("Manage estimates")).not.toBeInTheDocument();
    view.unmount();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ error: "Database unavailable" }, 503)));
    renderPage("developer");
    expect(await screen.findByRole("alert")).toHaveTextContent("Database unavailable");
  });

  it("lets a manager save and clear estimates and refreshes the totals", async () => {
    let points: number | undefined;
    const fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
      if (init?.method === "PUT") {
        points = JSON.parse(String(init.body)).storyPoints;
        return json({});
      }
      if (init?.method === "DELETE") {
        points = undefined;
        return json({});
      }
      if (path.startsWith("/api/workload/issues")) {
        return json({ issues: [{ _id: id, title: "Fix login", status: "open", storyPoints: points }], hasNext: false });
      }
      return json([{ userId: null, name: "Unassigned", points: points ?? 0, issueCount: 1, estimatedCount: points === undefined ? 0 : 1 }]);
    });
    vi.stubGlobal("fetch", fetchMock);
    const view = renderPage("technicalManager");
    expect(await screen.findByText("0 points · 0 of 1 estimated")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Story points"), "5");
    await userEvent.click(screen.getByRole("button", { name: "Save estimate" }));
    expect(await screen.findByText("5 points · 1 of 1 estimated")).toBeInTheDocument();
    expect(screen.getByText("Current estimate: 5")).toBeInTheDocument();
    view.unmount();
    renderPage("technicalManager");
    expect(await screen.findByText("5 points · 1 of 1 estimated")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear estimate" }));
    await waitFor(() => expect(screen.getByText("0 points · 0 of 1 estimated")).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledWith(`/api/workload/issues/${id}/estimate`, expect.objectContaining({ method: "DELETE" }));
  });

  it("shows API failures without pretending the estimate was saved", async () => {
    vi.stubGlobal("fetch", vi.fn(async (path: string, init?: RequestInit) => {
      if (init?.method === "PUT") return json({ error: "Permission denied" }, 403);
      if (path.startsWith("/api/workload/issues")) return json({ issues: [{ _id: id, title: "Fix login", status: "open" }], hasNext: false });
      return json([{ userId: null, name: "Unassigned", points: 0, issueCount: 1, estimatedCount: 0 }]);
    }));
    renderPage("technicalManager");
    await userEvent.type(await screen.findByLabelText("Story points"), "3");
    await userEvent.click(screen.getByRole("button", { name: "Save estimate" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Permission denied");
    expect(screen.getByText("Current estimate: Not estimated")).toBeInTheDocument();
  });
});
