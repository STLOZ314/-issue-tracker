import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { installFakeApi } from "./fakeApi";
import { renderAppAt, signedInAs, signedOut } from "./authHelpers";

vi.mock("../lib/authClient", () => ({
  authClient: {
    useSession: vi.fn(),
    signOut: vi.fn(),
    signIn: { email: vi.fn(), social: vi.fn() },
  },
}));

describe("IssueForge welcome page", () => {
  it("is public, introduces the app, and leads a signed-out person to sign in", async () => {
    const { fetchMock } = installFakeApi();
    renderAppAt("/welcome", signedOut);

    expect(screen.getByRole("heading", { name: "Turn issues into progress." })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Keep work moving" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "See the bigger picture" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Roles and permissions" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Quality Analyst" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Technical Manager" })).toBeInTheDocument();
    expect(within(screen.getByRole("contentinfo")).getByText("IssueForge by Ozzy Birge, AWD 1111 at Ranken Technical College")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("link", { name: "Sign in to get started" }));
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: "IssueForge" })).toHaveAttribute("href", "/welcome");
    expect(within(header).getByText("Turn issues into progress.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("opens the issue list for a signed-in person", async () => {
    installFakeApi();
    renderAppAt("/welcome", signedInAs("developer"));

    await userEvent.click(screen.getByRole("link", { name: "Open issues" }));
    expect(await screen.findByText("Showing 4 of 4 issues")).toBeInTheDocument();
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("link", { name: "IssueForge" })).toBeInTheDocument();
    expect(within(header).getByText("Turn issues into progress.")).toBeInTheDocument();
  });
});
