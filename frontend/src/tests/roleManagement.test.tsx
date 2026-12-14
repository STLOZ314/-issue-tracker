import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { AuthContext, type AuthState } from "../auth/AuthContext";
import { jsonResponse } from "./fakeApi";

const manager: AuthState = {
  status: "signed-in",
  user: { id: "manager", name: "Manager", email: "manager@example.com", role: "technicalManager" },
};

function renderApp(auth: AuthState) {
  return render(<AuthContext.Provider value={auth}><MemoryRouter initialEntries={["/roles"]}><App /></MemoryRouter></AuthContext.Provider>);
}

beforeEach(() => vi.restoreAllMocks());

describe("role management", () => {
  it("denies other roles access to the page and user list", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderApp({ status: "signed-in", user: { id: "dev", name: "Dev", email: "dev@example.com", role: "developer" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Only Technical Managers");
    expect(screen.queryByRole("link", { name: "Role management" })).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("assigns and removes another user's role, while preventing self changes", async () => {
    let role = "user";
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "PATCH") {
        role = JSON.parse(String(init.body)).role;
        return jsonResponse({ user: { role } });
      }
      expect(String(input)).toBe("/users?page=1");
      return jsonResponse({ users: [
        { id: "manager", name: "Manager", email: "manager@example.com", role: "technicalManager" },
        { id: "partner", name: "Partner", email: "partner@example.com", role },
      ], hasNext: false });
    });
    vi.stubGlobal("fetch", fetchMock);
    renderApp(manager);
    const user = userEvent.setup();
    expect(await screen.findByRole("heading", { name: "Role management" })).toBeInTheDocument();
    expect(await screen.findByLabelText("Role for Manager")).toBeDisabled();
    const partner = screen.getByText("partner@example.com").closest("li");
    expect(partner).not.toBeNull();
    const row = within(partner!);
    await user.selectOptions(row.getByLabelText("Role for Partner"), "qualityAnalyst");
    await user.click(row.getByRole("button", { name: "Save role" }));
    expect(await screen.findByText(/Role saved/)).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/users/partner/role", expect.objectContaining({
        method: "PATCH", body: JSON.stringify({ role: "qualityAnalyst" }),
      }));
      expect(screen.getByLabelText("Role for Partner")).toHaveValue("qualityAnalyst");
    });

    await user.selectOptions(screen.getByLabelText("Role for Partner"), "user");
    await user.click(within(screen.getByText("partner@example.com").closest("li")!).getByRole("button", { name: "Save role" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/users/partner/role", expect.objectContaining({
        method: "PATCH", body: JSON.stringify({ role: "user" }),
      }));
      expect(screen.getByLabelText("Role for Partner")).toHaveValue("user");
    });
  });

  it("surfaces user list failures instead of showing an empty list", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ error: "Database unavailable" }, 500)));
    renderApp(manager);
    expect(await screen.findByRole("alert")).toHaveTextContent("Database unavailable");
    expect(screen.queryByText("No users on this page.")).not.toBeInTheDocument();
  });
});
