import { ArrowRight, ChartNoAxesCombined, ClipboardList, Layers3, Sparkles } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "../auth/AuthContext";

const features = [
  { icon: ClipboardList, title: "Keep work moving", description: "Capture the details, track the status, and keep every issue in view." },
  { icon: Layers3, title: "See the bigger picture", description: "Move between the board, dashboard, and search as your work takes shape." },
  { icon: ChartNoAxesCombined, title: "Balance the workload", description: "Use story points to understand the open work across your team." },
];

const roleGuide = [
  { role: "Developer", can: "Create issues, mark assigned issues fixed, and log time.", cannot: "Cannot classify or close issues, delete issues, or manage roles." },
  { role: "Business Analyst", can: "Create, classify, close, and assign issues.", cannot: "Cannot delete issues or manage roles." },
  { role: "Quality Analyst", can: "Create issues and manage test cases on assigned issues.", cannot: "Cannot classify or close issues, delete issues, or manage roles." },
  { role: "Product Manager", can: "Create and assign issues.", cannot: "Cannot classify or close issues, delete issues, or manage roles." },
  { role: "Technical Manager", can: "Create, assign, and delete issues; manage story points and user roles; delete any comment.", cannot: "Cannot classify or close issues, or change their own role." },
];

export function WelcomePage() {
  const auth = useAuth();

  return (
    <div className="flex flex-col gap-12 sm:gap-16">
      <section className="grid overflow-hidden rounded-3xl bg-primary text-primary-foreground lg:grid-cols-[1.3fr_0.7fr]">
        <div className="flex flex-col items-start gap-6 p-6 sm:p-10 lg:p-14">
          <p className="rounded-full border border-primary-foreground/25 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-primary-foreground/80">Your team's work, in focus</p>
          <div>
            <p className="mb-3 text-sm font-semibold text-secondary">Welcome to IssueForge</p>
            <h2 className="max-w-xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Turn issues into progress.</h2>
          </div>
          <p className="max-w-lg text-base leading-relaxed text-primary-foreground/85">
            IssueForge gives your team one place to organize issues, understand priorities, and move work forward.
          </p>
          <Link to={auth.status === "signed-in" ? "/" : "/sign-in"} className={buttonVariants({ variant: "secondary", size: "lg", className: "h-11 px-5" })}>
            {auth.status === "signed-in" ? "Open issues" : "Sign in to get started"}
            <ArrowRight aria-hidden="true" />
          </Link>
          {auth.status === "signed-out" && (
            <Link to="/sign-up" className="text-sm font-medium text-primary-foreground underline underline-offset-4 hover:text-secondary">
              New here? Create an account
            </Link>
          )}
        </div>
        <div className="flex flex-col justify-center gap-3 border-t border-primary-foreground/15 bg-primary-foreground/5 p-6 sm:p-10 lg:border-t-0 lg:border-l">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary-foreground/70">A clearer path forward</p>
          {[
            ["01", "Capture", "Bring the details together."],
            ["02", "Prioritize", "Make the next step visible."],
            ["03", "Deliver", "Follow work through to done."],
          ].map(([number, title, detail]) => (
            <div key={number} className="flex gap-4 rounded-xl border border-primary-foreground/15 bg-primary-foreground/5 p-4">
              <span className="text-sm font-semibold text-secondary">{number}</span>
              <div><p className="font-semibold">{title}</p><p className="mt-1 text-sm text-primary-foreground/75">{detail}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="welcome-features" className="flex flex-col gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-foreground">Built for the whole team</p>
          <h2 id="welcome-features" className="mt-2 text-3xl font-semibold tracking-tight">From first report to finished work.</h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">A practical workspace for the details that matter and the people moving them forward.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {features.map(({ icon: Icon, title, description }) => (
            <article key={title} className="min-w-0 rounded-2xl border bg-card p-6 text-card-foreground shadow-sm">
              <div className="mb-5 inline-flex rounded-xl bg-accent p-3 text-accent-foreground">
                <Icon className="size-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
            </article>
          ))}
        </div>
      </section>
      <section aria-labelledby="role-guide" className="flex flex-col gap-4">
        <div>
          <h2 id="role-guide" className="text-2xl font-semibold">Roles and permissions</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            All signed-in users can view issues and workload. The five team roles can comment and request AI title suggestions.
            Some actions also require issue ownership or assignment, and some are available through the API only.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {roleGuide.map(({ role, can, cannot }) => (
            <article key={role} className="rounded-xl border bg-card p-5">
              <h3 className="font-semibold">{role}</h3>
              <p className="mt-2 text-sm"><strong>Can:</strong> {can}</p>
              <p className="mt-1 text-sm"><strong>Cannot:</strong> {cannot}</p>
            </article>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">New accounts have no team role and start with read-only access. Ask a Technical Manager to assign one.</p>
      </section>
      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-6 sm:flex-row sm:items-center sm:gap-6 sm:p-8">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground"><Sparkles aria-hidden="true" /></span>
        <div>
          <h2 className="text-xl font-semibold">A little help with the details</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Need a clearer issue title? Ask the AI helper for a suggestion, review it, and decide what to save.</p>
        </div>
      </section>
    </div>
  );
}
