import { useState, useCallback } from "react";
import { cn } from "~/lib/utils";
import { useAuth } from "~/lib/auth";
import { Link, useLocation } from "@tanstack/react-router";

interface NavItem {
  label: string;
  path: string;
  icon: string;
}

const navItems: NavItem[] = [
  { label: "Dashboard", path: "/dashboard", icon: "📊" },
  { label: "Time Tracking", path: "/time-tracking", icon: "⏱️" },
  { label: "Projects", path: "/projects", icon: "🏗️" },
  { label: "Invoicing", path: "/invoicing", icon: "💰" },
  { label: "Payroll", path: "/payroll", icon: "🧾" },
  { label: "HR", path: "/hr", icon: "👥" },
  { label: "Estimates", path: "/estimates", icon: "📋" },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = useCallback(async () => {
    setSigningOut(true);
    await logout();
  }, [logout]);

  return (
    <aside
      className={cn(
        "flex flex-col border-r border-slate-200 bg-slate-900 text-white transition-all duration-200",
        collapsed ? "w-16" : "w-64",
      )}
    >
      {/* Logo / Header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-700 px-4">
        {!collapsed && (
          <span className="text-lg font-bold tracking-tight text-amber-400">
            ConstructStack
          </span>
        )}
        {collapsed && (
          <span className="text-lg font-bold text-amber-400 mx-auto">CS</span>
        )}
        <button
          onClick={onToggle}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? "→" : "←"}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-2 py-4">
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.path);
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-amber-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white",
              )}
            >
              <span className="text-lg" role="img" aria-hidden>
                {item.icon}
              </span>
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* User area */}
      {user && (
        <div className="border-t border-slate-700 px-4 py-4">
          {!collapsed && (
            <div className="mb-2">
              <p className="text-sm font-medium text-white">{user.name}</p>
              <p className="text-xs text-slate-400">{user.companyName}</p>
            </div>
          )}
          <button
            onClick={handleSignOut}
            disabled={signingOut}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors disabled:opacity-50",
              collapsed && "justify-center",
            )}
          >
            <span role="img" aria-hidden>{signingOut ? "⏳" : "🚪"}</span>
            {!collapsed && <span>{signingOut ? "Signing out..." : "Sign out"}</span>}
          </button>
        </div>
      )}
    </aside>
  );
}