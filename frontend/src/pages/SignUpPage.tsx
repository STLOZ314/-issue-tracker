import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { Link, Navigate, useLocation } from "react-router";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAuth } from "../auth/AuthContext";
import { authClient } from "../lib/authClient";

const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100),
  email: z.email("Enter a valid email address.").max(254),
  password: z.string().min(8, "Use at least 8 characters.").max(128),
});
type SignUpValues = z.infer<typeof signUpSchema>;

export function SignUpPage() {
  const auth = useAuth();
  const location = useLocation();
  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });
  const from =
    typeof location.state === "object" && location.state !== null &&
    "from" in location.state && typeof location.state.from === "string"
      ? location.state.from
      : "/";

  async function onValid(values: SignUpValues) {
    try {
      const { error } = await authClient.signUp.email(values);
      if (error) {
        form.setError("root.server", { message: error.message ?? "Could not create your account." });
      }
    } catch (error) {
      form.setError("root.server", {
        message: error instanceof Error ? error.message : "Could not create your account.",
      });
    }
  }

  if (auth.status === "signed-in") return <Navigate to={from} replace />;

  return (
    <section className="mx-auto flex max-w-md flex-col gap-5 rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-foreground">Join the workspace</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight">Create account</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          New accounts can view issues. Ask a Technical Manager to assign a role before making changes.
        </p>
      </div>
      <form onSubmit={form.handleSubmit(onValid)} noValidate>
        <FieldGroup>
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sign-up-name">Name</FieldLabel>
                <Input {...field} id="sign-up-name" autoComplete="name" aria-invalid={fieldState.invalid} />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sign-up-email">Email</FieldLabel>
                <Input {...field} id="sign-up-email" type="email" autoComplete="email" aria-invalid={fieldState.invalid} />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <Controller
            name="password"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="sign-up-password">Password</FieldLabel>
                <Input {...field} id="sign-up-password" type="password" autoComplete="new-password" aria-invalid={fieldState.invalid} aria-describedby="sign-up-password-hint" />
                <p id="sign-up-password-hint" className="text-sm text-muted-foreground">Use at least 8 characters.</p>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          {form.formState.errors.root?.server?.message && (
            <FieldError>{form.formState.errors.root.server.message}</FieldError>
          )}
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Creating account..." : "Create account"}
          </Button>
        </FieldGroup>
      </form>
      <p className="text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/sign-in" state={location.state} className="font-medium text-primary underline-offset-4 hover:underline">Sign in</Link>
      </p>
    </section>
  );
}
