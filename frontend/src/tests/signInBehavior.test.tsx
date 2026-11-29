import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "../auth/AuthContext";
import { SignInPage } from "../pages/SignInPage";

const signIn = vi.hoisted(() => ({ email: vi.fn(), social: vi.fn() }));
vi.mock("../lib/authClient", () => ({ authClient: { signIn } }));

function renderSignIn(
  auth: AuthState = { status: "signed-out" },
  entry: string | { pathname: string; state: { from: string } } = "/sign-in",
) {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/sign-in" element={<SignInPage />} />
          <Route path="/edit/abc" element={<p>Requested issue</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe("Sign-in behavior", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("validates empty fields before calling the API", async () => {
    renderSignIn();
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findAllByRole("alert")).toHaveLength(2);
    expect(signIn.email).not.toHaveBeenCalled();
  });

  it("shows an email sign-in failure", async () => {
    signIn.email.mockResolvedValue({ error: { message: "Invalid credentials" } });
    renderSignIn();
    await userEvent.type(screen.getByLabelText("Email"), "eve@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Invalid credentials")).toBeInTheDocument();
  });

  it("redirects signed-in users to their requested page", () => {
    renderSignIn(
      { status: "signed-in", user: { id: "1", name: "Eve", email: "eve@example.com" } },
      { pathname: "/sign-in", state: { from: "/edit/abc" } },
    );
    expect(screen.getByText("Requested issue")).toBeInTheDocument();
  });

  it("shows an error when starting Google sign-in fails", async () => {
    signIn.social.mockResolvedValue({ error: { message: "Google is unavailable" } });
    renderSignIn();
    await userEvent.click(screen.getByRole("button", { name: "Sign in with Google" }));
    expect(await screen.findByText("Google is unavailable")).toBeInTheDocument();
  });
});
