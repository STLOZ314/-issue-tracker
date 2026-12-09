import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "../auth/AuthContext";
import { AddIssueForm } from "../components/AddIssueForm";
import { IssueEditPage } from "../pages/IssueEditPage";

const original = { title: "Old title", description: "Description", stepsToReproduce: "Steps", priority: "low" as const };
const issue = {
  ...original, _id: "64f0c0ffee0c0ffee0c0ff01", status: "open",
  classification: "unclassified", author: { userId: "u1", fullName: "User" },
  createdOn: "2026-01-01T00:00:00.000Z", comments: [], testCases: [], timeLog: [],
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => vi.unstubAllGlobals());

describe("title rewriter", () => {
  it("shows a suggestion without saving; cancel keeps the title and accept fills the form", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => json({ suggestion: { title: "Clear title", reason: "More specific" } }));
    vi.stubGlobal("fetch", fetchMock);
    const save = vi.fn();
    render(<AddIssueForm initial={original} onAdd={save} titleRewriter={{ issueId: issue._id, onUnauthorized: vi.fn() }} />);
    await userEvent.click(screen.getByRole("button", { name: "Suggest a clearer title" }));
    expect(await screen.findByText("Suggested title: Clear title")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Old title");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByLabelText("Title")).toHaveValue("Old title");
    await userEvent.click(screen.getByRole("button", { name: "Suggest a clearer title" }));
    await userEvent.click(await screen.findByRole("button", { name: "Accept" }));
    expect(screen.getByLabelText("Title")).toHaveValue("Clear title");
    expect(save).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(`/issues/${issue._id}/title-suggestion`, expect.objectContaining({ method: "POST", body: "{}" }));
  });

  it("shows a rate-limit message and redirects expired sessions", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(json({ error: "Please wait 9 seconds and try again." }, 429))
      .mockResolvedValueOnce(json({ error: "Please sign in first" }, 401));
    vi.stubGlobal("fetch", fetchMock);
    const onUnauthorized = vi.fn();
    render(<AddIssueForm initial={original} onAdd={vi.fn()} titleRewriter={{ issueId: issue._id, onUnauthorized }} />);
    await userEvent.click(screen.getByRole("button", { name: "Suggest a clearer title" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("wait 9 seconds");
    await userEvent.click(screen.getByRole("button", { name: "Suggest a clearer title" }));
    await waitFor(() => expect(onUnauthorized).toHaveBeenCalledOnce());
  });

  it("shows loading and handles an unusable suggestion", async () => {
    let finish: (response: Response) => void = () => {};
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => new Promise<Response>((resolve) => { finish = resolve; })));
    render(<AddIssueForm initial={original} onAdd={vi.fn()} titleRewriter={{ issueId: issue._id, onUnauthorized: vi.fn() }} />);
    await userEvent.click(screen.getByRole("button", { name: "Suggest a clearer title" }));
    expect(screen.getByRole("status")).toHaveTextContent("Thinking");
    expect(screen.getByRole("button", { name: "Suggest a clearer title" })).toBeDisabled();
    finish(json({ suggestion: { title: "x".repeat(81), reason: "Too long" } }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not get a title suggestion");
    expect(screen.getByLabelText("Title")).toHaveValue("Old title");
  });

  it.each([
    ["developer", true],
    [undefined, false],
  ])("shows the button according to permission for %s", async (role, visible) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(issue)));
    const auth: AuthState = { status: "signed-in", user: { id: "u1", name: "User", email: "u@example.test", role } };
    render(
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={[`/edit/${issue._id}`]}>
          <Routes><Route path="/edit/:id" element={<IssueEditPage />} /></Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );
    await screen.findByDisplayValue("Old title");
    expect(Boolean(screen.queryByRole("button", { name: "Suggest a clearer title" }))).toBe(visible);
  });
});
