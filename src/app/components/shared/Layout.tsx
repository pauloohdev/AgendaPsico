import React, { useState, useEffect } from "react";
import { NavLink, useNavigate } from "react-router";
import {
  BookOpen, CalendarDays, LayoutDashboard, Settings, LogOut,
  Sun, Moon, PanelLeftClose, PanelLeftOpen,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { toast } from "sonner";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const { profile, classData, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const isAdmin = profile?.role === "admin";

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem("sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try { localStorage.setItem("sidebar-collapsed", String(collapsed)); } catch {}
  }, [collapsed]);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
    toast.success("Sessão encerrada.");
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400"
        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-slate-100"
    }`;

  const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center gap-1 px-4 py-2 text-xs font-medium transition-colors ${
      isActive
        ? "text-blue-600 dark:text-blue-400"
        : "text-slate-400 dark:text-slate-500"
    }`;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex flex-col md:flex-row transition-colors">
      {/* ── Sidebar (desktop) ──────────────────────────────────────────── */}
      <aside
        className={`hidden md:flex flex-col bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 min-h-screen flex-shrink-0 transition-all duration-200 ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        {/* Logo + collapse toggle */}
        <div className={`flex items-center border-b border-slate-100 dark:border-slate-700 flex-shrink-0 ${collapsed ? "justify-center px-3 py-4" : "justify-between px-4 py-4"}`}>
          {!collapsed && (
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
                <BookOpen size={15} className="text-white" />
              </div>
              <span className="font-semibold text-slate-800 dark:text-slate-100 tracking-tight">Agenda Psico</span>
            </div>
          )}
          {collapsed && (
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
              <BookOpen size={15} className="text-white" />
            </div>
          )}
          {!collapsed && (
            <button
              onClick={() => setCollapsed(true)}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-200 transition"
              title="Recolher menu"
            >
              <PanelLeftClose size={16} />
            </button>
          )}
        </div>

        {/* Expand button when collapsed */}
        {collapsed && (
          <button
            onClick={() => setCollapsed(false)}
            className="w-9 h-9 mx-auto mt-2 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-200 transition"
            title="Expandir menu"
          >
            <PanelLeftOpen size={16} />
          </button>
        )}

        {/* Class info */}
        {classData && !collapsed && (
          <div className="px-3 py-2.5 mx-3 mt-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg border border-slate-100 dark:border-slate-600">
            <p className="text-xs text-slate-400 dark:text-slate-500 mb-0.5">Turma</p>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{classData.name}</p>
            {classData.semester && (
              <p className="text-xs text-slate-400 dark:text-slate-500">{classData.semester}</p>
            )}
          </div>
        )}

        {/* Nav links */}
        <nav className={`flex-1 py-4 space-y-1 ${collapsed ? "px-2" : "px-3"}`}>
          {collapsed ? (
            <>
              <NavLink
                to="/dashboard"
                title="Agenda"
                className={({ isActive }) =>
                  `flex items-center justify-center w-10 h-10 mx-auto rounded-lg transition-colors ${
                    isActive
                      ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400"
                      : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
                  }`
                }
              >
                <LayoutDashboard size={18} />
              </NavLink>
              {isAdmin && (
                <NavLink
                  to="/admin"
                  title="Gerenciar"
                  className={({ isActive }) =>
                    `flex items-center justify-center w-10 h-10 mx-auto rounded-lg transition-colors ${
                      isActive
                        ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400"
                        : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
                    }`
                  }
                >
                  <Settings size={18} />
                </NavLink>
              )}
            </>
          ) : (
            <>
              <NavLink to="/dashboard" className={navLinkClass}>
                <LayoutDashboard size={17} />
                Agenda
              </NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  <Settings size={17} />
                  Gerenciar
                </NavLink>
              )}
            </>
          )}
        </nav>

        {/* User + actions */}
        <div className={`border-t border-slate-100 dark:border-slate-700 py-3 ${collapsed ? "px-2" : "px-3"}`}>
          {collapsed ? (
            <div className="flex flex-col items-center gap-2">
              {/* Avatar */}
              <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center">
                <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                  {profile?.name?.charAt(0).toUpperCase()}
                </span>
              </div>
              {/* Theme toggle */}
              <button
                onClick={toggleTheme}
                title={theme === "dark" ? "Modo claro" : "Modo escuro"}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-200 transition"
              >
                {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
              </button>
              {/* Sign out */}
              <button
                onClick={handleSignOut}
                title="Sair"
                className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-500 transition"
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 px-3 py-2">
                <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                    {profile?.name?.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">{profile?.name}</p>
                  <p className="text-xs text-slate-400 dark:text-slate-500">{isAdmin ? "Representante" : "Aluno"}</p>
                </div>
                {/* Theme toggle */}
                <button
                  onClick={toggleTheme}
                  title={theme === "dark" ? "Modo claro" : "Modo escuro"}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-200 transition flex-shrink-0"
                >
                  {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
                </button>
              </div>
              <button
                onClick={handleSignOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 mt-1 rounded-lg text-sm text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-600 dark:hover:text-red-400 transition"
              >
                <LogOut size={16} />
                Sair
              </button>
            </>
          )}
        </div>
      </aside>

      {/* ── Main content ────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Mobile header */}
        <header className="md:hidden flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center">
              <BookOpen size={13} className="text-white" />
            </div>
            <div>
              <span className="font-semibold text-slate-800 dark:text-slate-100 text-sm">Agenda Psico</span>
              {classData && (
                <p className="text-xs text-slate-400 dark:text-slate-500 leading-none mt-0.5">{classData.name}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center">
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                {profile?.name?.charAt(0).toUpperCase()}
              </span>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 pb-20 md:pb-0">
          {children}
        </main>
      </div>

      {/* ── Bottom nav (mobile) ─────────────────────────────────────────── */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex items-center justify-around px-2 z-40">
        <NavLink to="/dashboard" className={mobileNavClass}>
          <LayoutDashboard size={22} />
          Agenda
        </NavLink>
        {isAdmin && (
          <NavLink to="/admin" className={mobileNavClass}>
            <Settings size={22} />
            Gerenciar
          </NavLink>
        )}
        <button
          onClick={handleSignOut}
          className="flex flex-col items-center gap-1 px-4 py-2 text-xs font-medium text-slate-400 dark:text-slate-500"
        >
          <LogOut size={22} />
          Sair
        </button>
      </nav>
    </div>
  );
}
