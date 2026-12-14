import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { AuthContext, type AuthState } from "../auth/AuthContext";
import { installFakeApi } from "./fakeApi";

const { signUpEmail } = vi.hoisted(() => ({ signUpEmail: vi.fn() }));
vi.mock("../lib/authClient", () => ({
  authClient: {
    signUp: { email: signUpEmail },
    signIn: { email: vi.fn(), social: vi.fn() },
    signOut: vi.fn(),
  },
}));

function renderApp(path: string, initial: AuthState = { status: "signed-out" }) {
  function Session() {
    const [auth, setAuth] = useState(initial);
    signUpEmail.mockImplementation(async () => {
      setAuth({ status: "signed-in", user: { id: "test", name: "Test User", email: "test@example.com" } });
      return { data: {}, error: null };
    });
    return <AuthContext.Provider value={auth}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></AuthContext.Provider>;
  }
  installFakeApi();
  return render(<Session />);
}

beforeEach(() => signUpEmail.mockReset());

describe("public account creation", () => {
  it("offers registration from sign-in and creates a read-only account", async () => {
    renderApp("/sign-in");
    const user = userEvent.setup();
    await user.click(within(screen.getByRole("main")).getByRole("link", { name: "Create account" }));
    expect(screen.getByRole("heading", { name: "Create account" })).toBeInTheDocument();
    expect(screen.getByText(/Technical Manager to assign a role/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Name"), "Test User");
    await user.type(screen.getByLabelText("Email"), "test@example.com");
    await user.type(screen.getByLabelText("Password"), "password-for-test");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(signUpEmail).toHaveBeenCalledWith({
      name: "Test User", email: "test@example.com", password: "password-for-test",
    });
    expect(await screen.findByText(/account has no role yet/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add issue" })).not.toBeInTheDocument();
  });

  it("validates the input before sending and displays server errors", async () => {
    renderApp("/sign-up");
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Name"), "Test User");
    await user.type(screen.getByLabelText("Email"), "test@example.com");
    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Use at least 8 characters.");
    expect(signUpEmail).not.toHaveBeenCalled();

    signUpEmail.mockResolvedValueOnce({ data: null, error: { message: "Account already exists" } });
    await user.type(screen.getByLabelText("Password"), "-and-longer");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Account already exists")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Create account" })).toBeInTheDocument();
  });
});
