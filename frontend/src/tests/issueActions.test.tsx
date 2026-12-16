import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IssueActions } from "../components/IssueActions";
import type { Issue } from "../types";
import { jsonResponse } from "./fakeApi";

const initial: Issue = {
  _id: "abc", title: "Issue", description: "Description", stepsToReproduce: "Steps",
  status: "open", priority: "low", classification: "unclassified",
  author: { userId: "author", fullName: "Author" },
  assignedTo: { userId: "current", fullName: "Current" },
  createdOn: "2026-01-01", testCases: [], timeLog: [],
};

function show(role: string, issue = initial) {
  function Wrapper() {
    const [current, setCurrent] = useState(issue);
    return <MemoryRouter><IssueActions issue={current} user={{ id: "current", role }} onChange={setCurrent}
      onDeleted={vi.fn()} onUnauthorized={vi.fn(async () => {})} /></MemoryRouter>;
  }
  return render(<Wrapper />);
}

beforeEach(() => vi.restoreAllMocks());

describe("issue actions", () => {
  it("lets an assigned Developer log time and mark fixed, but not close or delete", async () => {
    let updated = initial;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith("/time-log")) updated = { ...updated, timeLog: [{ hoursWorked: 1.5 }] };
      if (String(input).endsWith("/fixed")) updated = { ...updated, fixed: { fixedOnVersion: "1.0.0" } };
      expect(init?.method).toMatch(/POST|PATCH/);
      return jsonResponse(updated);
    });
    vi.stubGlobal("fetch", fetchMock);
    show("developer");
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Hours worked"), "1.5");
    await user.click(screen.getByRole("button", { name: "Log time" }));
    expect(await screen.findByText("Time logged.")).toBeInTheDocument();
    expect(screen.getByText("Total logged: 1.5 hours")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Fixed in version"), "1.0.0");
    await user.click(screen.getByRole("button", { name: "Mark fixed" }));
    expect(await screen.findByText("Fixed in version 1.0.0")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/issues/abc/fixed", expect.objectContaining({ body: JSON.stringify({ fixedOnVersion: "1.0.0" }) }));
    expect(screen.queryByRole("button", { name: "Close issue" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete issue" })).not.toBeInTheDocument();
  });

  it("hides assignment-dependent controls from unassigned users", () => {
    show("developer", { ...initial, assignedTo: { userId: "other", fullName: "Other" } });
    expect(screen.queryByRole("button", { name: "Mark fixed" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Log time" })).not.toBeInTheDocument();
  });

  it("shows a server refusal instead of claiming the action succeeded", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ error: "Not allowed" }, 403)));
    show("developer");
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Hours worked"), "1");
    await user.click(screen.getByRole("button", { name: "Log time" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Not allowed");
    expect(screen.queryByText("Time logged.")).not.toBeInTheDocument();
  });

  it("lets a Business Analyst choose an assignee, classify and close", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).startsWith("/users/assignable")) return jsonResponse({ users: [{ id: "dev", name: "Dev", role: "developer" }], hasNext: false });
      if (String(input).endsWith("/assign")) return jsonResponse({ ...initial, assignedTo: { userId: "dev", fullName: "Dev" } });
      if (String(input).endsWith("/classify")) return jsonResponse({ ...initial, classification: "approved" });
      if (String(input).endsWith("/status")) return jsonResponse({ ...initial, status: "closed" });
      throw new Error(`Unexpected request ${String(input)} ${init?.method}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    show("businessAnalyst");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Choose assignee" }));
    await user.selectOptions(await screen.findByLabelText("Assign to"), "dev");
    await user.click(screen.getByRole("button", { name: "Assign issue" }));
    expect(await screen.findByText("Assigned to: Dev")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Set classification"), "approved");
    await user.click(screen.getByRole("button", { name: "Save classification" }));
    expect(await screen.findByText("Classification: approved")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close issue" }));
    expect(await screen.findByText("Issue closed.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete issue" })).not.toBeInTheDocument();
  });

  it("lets an assigned Quality Analyst add and update a test result", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) =>
      jsonResponse({ ...initial, testCases: [{ _id: "case1", passed: init?.method === "PATCH" }] })));
    show("qualityAnalyst");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Add test case" }));
    const row = (await screen.findByText("Test case 1: Not passed")).parentElement!;
    await user.click(within(row).getByRole("button", { name: "Mark passed" }));
    expect(await screen.findByText("Test case 1: Passed")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close issue" })).not.toBeInTheDocument();
  });

  it.each([
    ["productManager", true, false],
    ["technicalManager", true, true],
  ])("shows assignment and deletion controls for %s", (role, mayAssign, mayDelete) => {
    show(role);
    expect(Boolean(screen.queryByRole("button", { name: "Choose assignee" }))).toBe(mayAssign);
    expect(Boolean(screen.queryByRole("button", { name: "Delete issue" }))).toBe(mayDelete);
    expect(screen.queryByRole("button", { name: "Close issue" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Set classification")).not.toBeInTheDocument();
  });
});
