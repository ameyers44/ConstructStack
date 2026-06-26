import { useState, useEffect, useCallback } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";
import { api } from "~/lib/api";
import type {
  ProjectData,
  ProjectStatus,
  ProjectListFilters,
  PaginatedResponse,
} from "~/lib/project-types";

export const Route = createFileRoute("/projects")({
  component: ProjectsPage,
});

const STATUS_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "planning", label: "Planning" },
  { value: "active", label: "Active" },
  { value: "on-hold", label: "On Hold" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const STATUS_VARIANTS: Record<ProjectStatus, "success" | "warning" | "danger" | "info" | "default"> = {
  planning: "default",
  active: "success",
  "on-hold": "warning",
  completed: "info",
  cancelled: "default",
};

function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ProjectListFilters>({
    status: "",
    search: "",
    page: 1,
    limit: 20,
  });
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.search) params.set("search", filters.search);
    if (filters.page) params.set("page", String(filters.page));
    if (filters.limit) params.set("limit", String(filters.limit));

    const res = await api.get<PaginatedResponse<ProjectData>>(
      `/api/projects?${params.toString()}`,
    );

    if (res.ok && res.data) {
      setProjects(res.data.data);
      setPagination({
        total: res.data.total,
        totalPages: res.data.totalPages,
      });
    } else {
      setError(res.error ?? "Failed to load projects");
      setProjects([]);
    }

    setLoading(false);
  }, [filters]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage construction projects, budgets, and timelines
          </p>
        </div>
        <Link to="/projects/create">
          <Button>+ New Project</Button>
        </Link>
      </div>

      {/* Filters */}
      <Card>
        <CardContent>
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[200px] flex-1">
              <Input
                label="Search"
                type="text"
                placeholder="Project name or client..."
                value={filters.search}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))
                }
              />
            </div>
            <div className="w-44">
              <Select
                label="Status"
                value={filters.status}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, status: e.target.value as ProjectStatus | "", page: 1 }))
                }
                options={STATUS_OPTIONS}
              />
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setFilters({ status: "", search: "", page: 1, limit: 20 })
              }
            >
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Project List */}
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-300 border-t-amber-600" />
          <span className="ml-3 text-sm text-slate-500">Loading projects...</span>
        </div>
      ) : error ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-red-700">{error}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={fetchProjects}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : projects.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-slate-500">No projects found</p>
            <Link to="/projects/create">
              <Button variant="outline" size="sm" className="mt-3">
                Create your first project
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((proj) => {
              const budgetPct = proj.budgetAmount && proj.spentAmount !== undefined
                ? Math.round((proj.spentAmount / proj.budgetAmount) * 100)
                : proj.progress ?? 0;

              const isOverBudget = budgetPct > 90;

              return (
                <Link key={proj.id} to={`/projects/${proj.id}`} className="block">
                  <Card className="transition-shadow hover:shadow-md cursor-pointer">
                    <CardContent className="space-y-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-semibold text-slate-900">
                            {proj.name}
                          </h3>
                          <p className="text-sm text-slate-500">
                            {[proj.client, proj.location].filter(Boolean).join(" · ") || "—"}
                          </p>
                        </div>
                        <Badge variant={STATUS_VARIANTS[proj.status]}>
                          {proj.status}
                        </Badge>
                      </div>

                      {/* Progress Bar */}
                      {budgetPct > 0 && (
                        <div>
                          <div className="mb-1 flex justify-between text-xs text-slate-500">
                            <span>{budgetPct}% complete</span>
                            {proj.endDate && <span>Due {proj.endDate}</span>}
                          </div>
                          <div className="h-2 rounded-full bg-slate-200">
                            <div
                              className={`h-2 rounded-full ${
                                isOverBudget ? "bg-red-500" : "bg-emerald-500"
                              }`}
                              style={{ width: `${Math.min(budgetPct, 100)}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Budget */}
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">
                          Contract:{" "}
                          <span className="font-medium text-slate-900">
                            {formatCurrency(proj.contractAmount)}
                          </span>
                        </span>
                        {proj.spentAmount !== undefined && (
                          <span className="text-slate-500">
                            Spent:{" "}
                            <span className="font-medium text-slate-900">
                              {formatCurrency(proj.spentAmount)}
                            </span>
                            <span className={`ml-1 ${isOverBudget ? "text-red-600" : "text-slate-400"}`}>
                              ({budgetPct}%)
                            </span>
                          </span>
                        )}
                      </div>

                      {/* Cost codes count */}
                      {proj.costCodes && (
                        <p className="text-xs text-slate-400">
                          {proj.costCodes.length} cost code{proj.costCodes.length !== 1 ? "s" : ""}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 pt-4">
              <p className="text-xs text-slate-500">
                Page {filters.page} of {pagination.totalPages} ({pagination.total} total)
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!filters.page || filters.page <= 1}
                  onClick={() =>
                    setFilters((f) => ({ ...f, page: (f.page ?? 1) - 1 }))
                  }
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!filters.page || filters.page >= pagination.totalPages}
                  onClick={() =>
                    setFilters((f) => ({ ...f, page: (f.page ?? 1) + 1 }))
                  }
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}