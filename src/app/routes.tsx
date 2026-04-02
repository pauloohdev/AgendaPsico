import { createBrowserRouter, Navigate } from "react-router";
import { useAuth } from "./context/AuthContext";
import React, { useEffect } from "react";
import { toast } from "sonner";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import DashboardPage from "./pages/DashboardPage";
import AdminPage from "./pages/AdminPage";

// Protected route — waits for auth, redirects if not logged in
function ProtectedRoute({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) {
  const { token, profile, loading, refreshProfile } = useAuth();

  // If we have a token but no profile, try to refresh once
  useEffect(() => {
    if (!loading && token && !profile) {
      refreshProfile().catch((err) => {
        console.error("ProtectedRoute: falha ao recarregar perfil:", err);
        toast.error("Não foi possível carregar seu perfil. Faça login novamente.");
      });
    }
  }, [loading, token, profile, refreshProfile]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-7 h-7 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  // Still have a token but profile not loaded yet — keep showing spinner
  if (token && !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-7 h-7 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!token || !profile) return <Navigate to="/" replace />;
  if (adminOnly && profile.role !== "admin") return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

// Public route — redirects to dashboard if already logged in
function PublicRoute({ children }: { children: React.ReactNode }) {
  const { token, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-7 h-7 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (token && profile) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <PublicRoute><LoginPage /></PublicRoute>,
  },
  {
    path: "/signup",
    element: <PublicRoute><SignupPage /></PublicRoute>,
  },
  {
    path: "/dashboard",
    element: <ProtectedRoute><DashboardPage /></ProtectedRoute>,
  },
  {
    path: "/admin",
    element: <ProtectedRoute adminOnly><AdminPage /></ProtectedRoute>,
  },
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
]);
