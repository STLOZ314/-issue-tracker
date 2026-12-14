import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { describe, expect, it, vi } from "vitest";
import App from "../App";
import { searchIssues } from "../api";
import { AuthContext } from "../auth/AuthContext";
import { SearchPage } from "../pages/SearchPage";
import { installFakeApi, jsonResponse, makeIssue } from "./fakeApi";

function LocationControls() {
  const { search } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output aria-label="Address">{search}</output>
      <button onClick={() => navigate(-1)}>Back</button>
    </>
  );
}

function renderSearch(path = "/search", onUnauthorized?: () => void | Promise<void>) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LocationControls />
      <SearchPage onUnauthorized={onUnauthorized} />
    </MemoryRouter>,
  );
}

describe("Search behavior", () => {
  it("encodes provided API filters and omits empty ones", async () => {
    const { seen } = installFakeApi();
    await searchIssues({ q: "a & b", status: "open", page: 2, limit: 5 });
    const url = new URL(seen[0].url, "http://localhost");
    expect(url.searchParams.get("q")).toBe("a & b");
    expect(url.searchParams.get("status")).toBe("open");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.has("priority")).toBe(false);
    await searchIssues({});
    expect(seen[1].url).toBe("/issues");
  });

  it("reads filters from the URL and falls back safely for invalid values", async () => {
    const { seen } = installFakeApi();
    renderSearch("/search?q=login&status=banana&priority=wrong&sort=wrong&page=2oops");
    await screen.findByText("Login button does nothing");
    expect(screen.getByLabelText("Search words")).toHaveValue("login");
    expect(screen.getByLabelText("Status")).toHaveValue("any");
    expect(screen.getByLabelText("Priority")).toHaveValue("any");
    expect(screen.getByLabelText("Sort")).toHaveValue("-createdOn");
    expect(screen.getByText("Page 1")).toBeInTheDocument();
    expect(new URL(seen[0].url, "http://localhost").searchParams.get("page")).toBe("1");
  });

  it("resets the page on search and restores the draft on Back", async () => {
    installFakeApi();
    renderSearch("/search?q=login&page=2");
    await screen.findByText("No issues match your search.");
    const input = screen.getByLabelText("Search words");
    await userEvent.clear(input);
    await userEvent.type(input, "footer");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(await screen.findByText("Footer links are broken")).toBeInTheDocument();
    expect(screen.getByLabelText("Address")).toHaveTextContent("?q=footer");
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByLabelText("Search words")).toHaveValue("login");
    expect(screen.getByText("Page 2")).toBeInTheDocument();
  });

  it("clears the draft, URL filters, sort and page to restore all results", async () => {
    installFakeApi();
    renderSearch("/search?q=login&status=open&priority=high&sort=createdOn&page=2");
    await screen.findByText("No issues match your search.");
    await userEvent.clear(screen.getByLabelText("Search words"));
    await userEvent.type(screen.getByLabelText("Search words"), "unsent draft");
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(await screen.findByText("Footer links are broken")).toBeInTheDocument();
    expect(screen.getByLabelText("Address")).toBeEmptyDOMElement();
    expect(screen.getByLabelText("Search words")).toHaveValue("");
    expect(screen.getByLabelText("Status")).toHaveValue("any");
    expect(screen.getByLabelText("Priority")).toHaveValue("any");
    expect(screen.getByLabelText("Sort")).toHaveValue("-createdOn");
    expect(screen.getByText("Page 1")).toBeInTheDocument();
  });

  it("pages results and disables Next on a short page", async () => {
    installFakeApi(Array.from({ length: 6 }, (_, index) => makeIssue(index + 1)));
    renderSearch();
    await screen.findByText("Issue number 6");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Issue number 1")).toBeInTheDocument();
    expect(screen.getByText("Page 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("ignores an older response after a filter change", async () => {
    let resolveOld: ((response: Response) => void) | undefined;
    vi.stubGlobal("fetch", vi.fn((input: RequestInfo | URL) => {
      const url = new URL(String(input), "http://localhost");
      if (!url.searchParams.has("status")) {
        return new Promise<Response>((resolve) => { resolveOld = resolve; });
      }
      return Promise.resolve(jsonResponse([makeIssue(2, { title: "New result" })]));
    }));
    renderSearch();
    expect(screen.getByRole("status", { name: "Loading results" })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Status"), "open");
    expect(await screen.findByText("New result")).toBeInTheDocument();
    expect(resolveOld).toBeDefined();
    await act(async () => {
      resolveOld?.(jsonResponse([makeIssue(1, { title: "Old result" })]));
    });
    expect(screen.queryByText("Old result")).not.toBeInTheDocument();
  });

  it("shows a sign-out error if a 401 cannot be handled", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ error: "Please sign in first" }, 401)));
    const onUnauthorized = vi.fn().mockRejectedValue(new Error("Could not sign out"));
    renderSearch("/search", onUnauthorized);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not sign out");
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it("links signed-in users to search and opens a result", async () => {
    installFakeApi();
    render(
      <AuthContext.Provider value={{
        status: "signed-in",
        user: { id: "1", name: "Eve", email: "eve@example.com", role: "developer" },
      }}>
        <MemoryRouter initialEntries={["/"]}>
          <App />
        </MemoryRouter>
      </AuthContext.Provider>,
    );
    await screen.findByText("Showing 4 of 4 issues");
    await userEvent.click(screen.getByRole("link", { name: "Search" }));
    expect(await screen.findByRole("heading", { name: "Search issues" })).toBeInTheDocument();
    await screen.findByText("Login button does nothing");
    const buttons = screen.getAllByRole("button", { name: "View" });
    await userEvent.click(buttons[0]);
    expect(await screen.findByRole("heading", { name: "Edit issue" })).toBeInTheDocument();
  });
});
