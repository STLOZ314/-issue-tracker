import { Link, Outlet, Route, Routes, useNavigate } from "react-router";
import { Hammer } from "lucide-react";
import { Toaster } from "@/components/ui/toast";
import { RequireAuth } from "./auth/RequireAuth";
import { useAuth } from "./auth/AuthContext";
import { can, hasRole } from "./auth/permissions";
import { useExpiredSession } from "./auth/useExpiredSession";
import { NavBar } from "./components/NavBar";
import { IssueListPage } from "./pages/IssueListPage";
import { IssueEditPage } from "./pages/IssueEditPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { SearchPage } from "./pages/SearchPage";
import { SignInPage } from "./pages/SignInPage";
import { SignUpPage } from "./pages/SignUpPage";
import { BoardPage } from "./pages/BoardPage";
import { DashboardPage } from "./pages/DashboardPage";
import { WorkloadPage } from "./pages/WorkloadPage";
import { WelcomePage } from "./pages/WelcomePage";
import { RoleManagementPage } from "./pages/RoleManagementPage";

function Layout() {
  return (
    <>
      <header className="border-b bg-card">
        <div className="border-b bg-primary text-primary-foreground">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4 sm:px-6">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
              <Hammer className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <Link to="/welcome" className="text-lg font-bold tracking-tight">IssueForge</Link>
                <h1 className="text-sm font-medium text-primary-foreground/75">Issue Tracker</h1>
              </div>
              <p className="text-xs text-primary-foreground/80">Turn issues into progress.</p>
            </div>
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <NavBar />
        </div>
      </header>
      <main className="mx-auto min-h-[65vh] max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>
      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-sm text-muted-foreground sm:px-6">
          <p>IssueForge <span aria-hidden="true">/</span> Turn issues into progress.</p>
          <Link to="/welcome" className="font-medium text-primary underline-offset-4 hover:underline">About IssueForge</Link>
        </div>
      </footer>
      <Toaster />
    </>
  );
}

function RoutedIssueListPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const handleExpired = useExpiredSession();
  const role = auth.status === "signed-in" ? auth.user.role : undefined;

  return (
    <>
      {!hasRole(role) && (
        <p className="mb-4 rounded-md border p-3 text-sm text-muted-foreground">
          You are signed in, but your account has no role yet. Some actions on existing issues may still be allowed based on ownership or assignment.
        </p>
      )}
      <IssueListPage
        onSelect={(id) => navigate(`/edit/${id}`)}
        onUnauthorized={handleExpired}
        canCreate={can(role, "issue:create")}
        canChangeStatus={hasRole(role)}
        canDelete={can(role, "issue:delete")}
      />
    </>
  );
}

function SearchRoute() {
  const navigate = useNavigate();
  const handleExpired = useExpiredSession();
  return <SearchPage onSelect={(id) => navigate(`/edit/${id}`)} onUnauthorized={handleExpired} />;
}

function BoardRoute() {
  const navigate = useNavigate();
  const auth = useAuth();
  const handleExpired = useExpiredSession()
  const role = auth.status === 'signed-in' ? auth.user.role : undefined;

  return (
    <BoardPage 
      onSelect={(id) => navigate(`/edit/${id}`)}
      onUnauthorized={handleExpired}
      canChangeStatus={hasRole(role)}
     
    />
  )
}
        
function DashboardRoute() {
  const handleExpired = useExpiredSession();
  return <DashboardPage onUnauthorized={handleExpired} />;
}

function RoleManagementRoute() {
  const auth = useAuth();
  if (auth.status !== "signed-in" || !can(auth.user.role, "user:set-role")) {
    return <p role="alert">Only Technical Managers can manage roles.</p>;
  }
  return <RoleManagementPage currentUserId={auth.user.id} />;
}

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="sign-in" element={<SignInPage />} />
        <Route path="sign-up" element={<SignUpPage />} />
        <Route path="welcome" element={<WelcomePage />} />
        <Route element={<RequireAuth />}>
          <Route index element={<RoutedIssueListPage />} />
          <Route path="edit/:id" element={<IssueEditPage />} />
          <Route path="search" element={<SearchRoute />} />
          <Route path="board" element={<BoardRoute/>} />
          <Route path="dashboard" element={<DashboardRoute />} />
          <Route path="workload" element={<WorkloadPage />} />
          <Route path="roles" element={<RoleManagementRoute />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default App;
