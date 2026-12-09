import { ArrowRight, LayoutDashboard, ListChecks, Search } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "../auth/AuthContext";

const features = [
  { icon: ListChecks, title: "Keep work moving", description: "Track issues from the first report through to resolution." },
  { icon: LayoutDashboard, title: "See the bigger picture", description: "Use the board and dashboard to understand the status of your work." },
  { icon: Search, title: "Find what matters", description: "Search and filter issues to get back to the right details." },
];

export function WelcomePage() {
  const auth = useAuth();

  return (
    <div className="flex flex-col gap-8 py-4 sm:py-8">
      <section className="overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground sm:p-10">
        <div className="flex max-w-2xl flex-col items-start gap-5">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary-foreground/80">Welcome to IssueForge</p>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">Turn issues into progress.</h2>
          <p className="max-w-xl text-base leading-relaxed text-primary-foreground/90">
            IssueForge helps your team organize, prioritize, and follow issues from report to resolution.
          </p>
          <Link to={auth.status === "signed-in" ? "/" : "/sign-in"} className={buttonVariants({ variant: "secondary", size: "lg" })}>
            {auth.status === "signed-in" ? "Open issues" : "Sign in to get started"}
            <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section aria-labelledby="welcome-features" className="flex flex-col gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">A clearer workflow</p>
          <h2 id="welcome-features" className="mt-1 text-2xl font-semibold tracking-tight">Everything in its place</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {features.map(({ icon: Icon, title, description }) => (
            <article key={title} className="min-w-0 rounded-xl border bg-card p-5 text-card-foreground">
              <div className="mb-4 inline-flex rounded-lg bg-accent p-2 text-accent-foreground">
                <Icon className="size-5" aria-hidden="true" />
              </div>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
