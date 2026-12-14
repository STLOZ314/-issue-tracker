import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { Link, Navigate, useLocation, useSearchParams } from "react-router";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuth } from "../auth/AuthContext";
import { authClient } from "../lib/authClient";

const signInSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});
type SignInValues = z.infer<typeof signInSchema>;

function describeProblem(code: string | null): string | null {
  if (code === null) return null;
  if (code === "account_not_linked") {
    return "That Google email already belongs to a password account, so Google cannot sign you in to it. Sign in with your email and password instead.";
  }
  return "Sign-in did not work. Please try again.";
}

export function SignInPage() {
  const auth = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();
  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const from =
    typeof location.state === "object" && location.state !== null &&
    "from" in location.state && typeof location.state.from === "string"
      ? location.state.from
      : "/";
  const linkProblem = describeProblem(params.get("error"));

  async function onValid(values: SignInValues) {
    try {
      const { error } = await authClient.signIn.email(values);
      if (error) {
        form.setError("root.server", { message: error.message ?? "Sign-in did not work" });
      }
    } catch (error) {
      form.setError("root.server", {
        message: error instanceof Error ? error.message : "Sign-in did not work",
      });
    }
  }

  if (auth.status === "signed-in") {
    return <Navigate to={from} replace />;
  }

  async function onGoogle() {
    form.clearErrors("root.server");
    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: `${window.location.origin}/`,
        errorCallbackURL: `${window.location.origin}/sign-in`,
      });
      if (error) {
        form.setError("root.server", { message: error.message ?? "Sign-in did not work" });
      }
    } catch (error) {
      form.setError("root.server", {
        message: error instanceof Error ? error.message : "Sign-in did not work",
      });
    }
  }

  return (
    <section className="mx-auto flex max-w-md flex-col gap-5 rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-foreground">Your workspace awaits</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight">Sign in</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Pick up where you left off and keep your team's work moving.</p>
      </div>
      {linkProblem && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {linkProblem}
        </p>
      )}
      <form onSubmit={form.handleSubmit(onValid)} noValidate>
        <FieldGroup>
          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sign-in-email">Email</FieldLabel>
                <Input {...field} id="sign-in-email" type="email" autoComplete="email" aria-invalid={fieldState.invalid} />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <Controller
            name="password"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sign-in-password">Password</FieldLabel>
                <Input {...field} id="sign-in-password" type="password" autoComplete="current-password" aria-invalid={fieldState.invalid} />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          {form.formState.errors.root?.server?.message && (
            <FieldError>{form.formState.errors.root.server.message}</FieldError>
          )}
          <Button type="submit" disabled={form.formState.isSubmitting}>
            Sign in
          </Button>
        </FieldGroup>
      </form>
      <Button type="button" variant="outline" onClick={onGoogle}>
        Sign in with Google
      </Button>
      <p className="text-sm text-muted-foreground">
        New to IssueForge?{" "}
        <Link to="/sign-up" state={location.state} className="font-medium text-primary underline-offset-4 hover:underline">Create account</Link>
      </p>
    </section>
  );
}
