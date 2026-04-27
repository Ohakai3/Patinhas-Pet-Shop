import { useEffect, useState, type ReactNode } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import Home from "@/pages/Home";
import AdminLayout from "@/pages/AdminLayout";
import AdminLogin from "@/pages/AdminLogin";
import AdminDashboard from "@/pages/AdminDashboard";
import AdminServices from "@/pages/AdminServices";
import AdminBookings from "@/pages/AdminBookings";
import AdminReports from "@/pages/AdminReports";
import AdminSettings from "@/pages/AdminSettings";
import { getAdminToken } from "@/lib/adminAuth";

const queryClient = new QueryClient();

function RequireAdmin({ children }: { children: ReactNode }) {
  const [, setLocation] = useLocation();
  const [checking, setChecking] = useState(true);
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    const token = getAdminToken();
    if (!token) {
      setLocation("/admin/login");
      return;
    }
    fetch("/api/admin/me", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => {
        if (r.ok) {
          setAuthed(true);
        } else {
          setLocation("/admin/login");
        }
      })
      .catch(() => setLocation("/admin/login"))
      .finally(() => setChecking(false));
  }, [setLocation]);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-muted-foreground">Verificando acesso...</div>
      </div>
    );
  }
  if (!authed) return null;
  return <AdminLayout>{children}</AdminLayout>;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />

      <Route path="/admin/login" component={AdminLogin} />

      <Route path="/admin">
        <RequireAdmin>
          <AdminDashboard />
        </RequireAdmin>
      </Route>

      <Route path="/admin/services">
        <RequireAdmin>
          <AdminServices />
        </RequireAdmin>
      </Route>

      <Route path="/admin/bookings">
        <RequireAdmin>
          <AdminBookings />
        </RequireAdmin>
      </Route>

      <Route path="/admin/relatorios">
        <RequireAdmin>
          <AdminReports />
        </RequireAdmin>
      </Route>

      <Route path="/admin/configuracoes">
        <RequireAdmin>
          <AdminSettings />
        </RequireAdmin>
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
