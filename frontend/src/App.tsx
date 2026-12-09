import { Outlet, Route, Routes, useNavigate } from "react-router";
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
import { BoardPage } from "./pages/BoardPage";
import { DashboardPage } from "./pages/DashboardPage";
import { WorkloadPage } from "./pages/WorkloadPage";

function Layout() {
  return (
    <>
      <header className="border-b">
        <div className="mx-auto flex max-w-4xl flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">Signal Harbor</p>
            <h1 className="text-xl font-semibold">Issue Tracker</h1>
            <p className="text-sm text-muted-foreground">Bring every issue into focus.</p>
          </div>
          <NavBar />
        </div>
      </header>
      <main className="mx-auto max-w-4xl p-4">
        <Outlet />
      </main>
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
          You are signed in, but your account has no role yet, so you can look but not change anything.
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

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="sign-in" element={<SignInPage />} />
        <Route element={<RequireAuth />}>
          <Route index element={<RoutedIssueListPage />} />
          <Route path="edit/:id" element={<IssueEditPage />} />
          <Route path="search" element={<SearchRoute />} />
          <Route path="board" element={<BoardRoute/>} />
          <Route path="dashboard" element={<DashboardRoute />} />
          <Route path="workload" element={<WorkloadPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default App;
