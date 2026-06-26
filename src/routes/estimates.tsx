import { useState, useEffect, useCallback } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";
import { api } from "~/lib/api";
import type {
  EstimateData,
  EstimateStatus,
  EstimateListFilters,
  PaginatedResponse,
} from "~/lib/estimate-types";

export const Route = createFileRoute("/estimates")({
  component: EstimatesPage,
});

const STATUS_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
  { value: "converted", label: "Converted" },
];

const STATUS_VARIANTS: Record<EstimateStatus, "success" | "warning" | "danger" | "info" | "default"> = {
  draft: "default",
  sent: "info",
  accepted: "success",
  rejected: "danger",
  converted: "info",
};

const PIPELINE_STAGES: { key: EstimateStatus; label: string; description: string }[] = [
  { key: "draft", label: "Draft", description: "Being prepared" },
  { key: "sent", label: "Sent", description: "Awaiting response" },
  { key: "accepted", label: "Accepted", description: "Won — ready to convert" },
  { key: "converted", label: "Converted", description: "Became a project" },
  { key: "rejected", label: "Rejected", description: "Not awarded" },
];

function formatCurrency(val: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);
}

function EstimatesPage() {
  const [estimates, setEstimates] = useState<EstimateData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<EstimateListFilters>({
    status: "",
    search: "",
    page: 1,
    limit: 50,
  });
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  // Summary stats
  const [summary, setSummary] = useState({
    inReview: 0,
    wonThisMonth: 0,
    winRate: 0,
    pipelineValue: 0,
  });

  const fetchEstimates = useCallback(async () => {
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.search) params.set("search", filters.search);
    if (filters.page) params.set("page", String(filters.page));
    if (filters.limit) params.set("limit", String(filters.limit));

    const res = await api.get<PaginatedResponse<EstimateData>>(
      `/api/estimates?${params.toString()}`,
    );

    if (res.ok && res.data) {
      setEstimates(res.data.data);
      setPagination({
        total: res.data.total,
        totalPages: res.data.totalPages,
      });

      // Compute summary from all data (first page)
      if (res.data.data.length > 0) {
        const sent = res.data.data.filter((e) => e.status === "sent").length;
        const accepted = res.data.data.filter((e) => e.status === "accepted").length;
        const rejected = res.data.data.filter((e) => e.status === "rejected").length;
        const totalDecided = accepted + rejected;
        const pipelineTotal = res.data.data
          .filter((e) => e.status !== "rejected" && e.status !== "converted")
          .reduce((s, e) => s + e.total, 0);

        setSummary({
          inReview: sent,
          wonThisMonth: accepted,
          winRate: totalDecided > 0 ? Math.round((accepted / totalDecided) * 100) : 0,
          pipelineValue: pipelineTotal,
        });
      }
    } else {
      setError(res.error ?? "Failed to load estimates");
      setEstimates([]);
    }

    setLoading(false);
  }, [filters]);

  useEffect(() => {
    fetchEstimates();
  }, [fetchEstimates]);

  // Group estimates by status for Kanban columns
  const groupedByStatus = PIPELINE_STAGES.reduce(
    (acc, stage) => {
      acc[stage.key] = estimates.filter((e) => e.status === stage.key);
      return acc;
    },
    {} as Record<EstimateStatus, EstimateData[]>,
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Estimates</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create and manage bids, estimates, and proposals
          </p>
        </div>
        <Link to="/estimates/create">
          <Button>+ New Estimate</Button>
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">In Review</p>
            <p className="text-2xl font-bold text-slate-900">{summary.inReview}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">Won This Month</p>
            <p className="text-2xl font-bold text-emerald-600">{summary.wonThisMonth}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">Win Rate</p>
            <p className="text-2xl font-bold text-slate-900">{summary.winRate}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">Pipeline Value</p>
            <p className="text-2xl font-bold text-slate-900">
              {summary.pipelineValue > 0 ? formatCurrency(summary.pipelineValue) : "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent>
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[200px] flex-1">
              <Input
                label="Search"
                type="text"
                placeholder="Estimate #, project name, or client..."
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
                  setFilters((f) => ({ ...f, status: e.target.value as EstimateStatus | "", page: 1 }))
                }
                options={STATUS_OPTIONS}
              />
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setFilters({ status: "", search: "", page: 1, limit: 50 })
              }
            >
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Pipeline / Kanban View */}
      {loading ? (
        <div className="flex items-center justify-center py-24">
          <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-300 border-t-amber-600" />
          <span className="ml-3 text-sm text-slate-500">Loading estimates...</span>
        </div>
      ) : error ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-red-700">{error}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={fetchEstimates}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : estimates.length === 0 && !filters.status ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-slate-500">No estimates yet</p>
            <Link to="/estimates/create">
              <Button variant="outline" size="sm" className="mt-3">
                Create your first estimate
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* When a specific status filter is active, show table view */}
          {filters.status ? (
            <Card>
              <CardHeader>
                <h2 className="text-lg font-semibold text-slate-900">
                  {STATUS_OPTIONS.find((o) => o.value === filters.status)?.label ?? "Estimates"}
                  {" "}({pagination.total})
                </h2>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                        <th className="pb-3 pr-4">Estimate</th>
                        <th className="pb-3 pr-4">Project</th>
                        <th className="pb-3 pr-4">Client</th>
                        <th className="pb-3 pr-4 text-right">Amount</th>
                        <th className="pb-3 pr-4">Status</th>
                        <th className="pb-3" />
                      </tr>
                    </thead>
                    <tbody>
                      {estimates.map((est) => (
                        <Link
                          key={est.id}
                          to={`/estimates/${est.id}`}
                          className="block border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors"
                        >
                          <tr className="cursor-pointer">
                            <td className="py-3 pr-4 font-medium text-slate-900">
                              {est.estimateNumber}
                            </td>
                            <td className="py-3 pr-4 text-slate-600">
                              {est.projectName}
                            </td>
                            <td className="py-3 pr-4 text-slate-600">
                              {est.client ?? "—"}
                            </td>
                            <td className="py-3 pr-4 text-right text-slate-900">
                              {formatCurrency(est.total)}
                            </td>
                            <td className="py-3 pr-4">
                              <Badge variant={STATUS_VARIANTS[est.status]}>
                                {est.status}
                              </Badge>
                            </td>
                            <td className="py-3">
                              <span className="text-xs text-slate-400">View &rarr;</span>
                            </td>
                          </tr>
                        </Link>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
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
              </CardContent>
            </Card>
          ) : (
            /* Kanban Pipeline View */
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {PIPELINE_STAGES.map((stage) => {
                const stageEstimates = groupedByStatus[stage.key];
                const isRejectedOrConverted =
                  stage.key === "rejected" || stage.key === "converted";

                return (
                  <div key={stage.key} className="flex flex-col">
                    {/* Column Header */}
                    <div className="mb-3 flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          {stage.label}
                        </h3>
                        <p className="text-xs text-slate-400">{stage.description}</p>
                      </div>
                      <Badge
                        variant={isRejectedOrConverted ? "default" : "info"}
                      >
                        {stageEstimates.length}
                      </Badge>
                    </div>

                    {/* Column Body */}
                    <div className="flex-1 space-y-3">
                      {stageEstimates.length === 0 ? (
                        <div className="rounded-lg border-2 border-dashed border-slate-200 px-3 py-8 text-center">
                          <p className="text-xs text-slate-400">No estimates</p>
                        </div>
                      ) : (
                        stageEstimates.map((est) => (
                          <Link
                            key={est.id}
                            to={`/estimates/${est.id}`}
                            className="block"
                          >
                            <Card className="transition-shadow hover:shadow-md cursor-pointer">
                              <CardContent className="space-y-2 py-3 px-4">
                                <div className="flex items-start justify-between">
                                  <p className="text-xs font-mono font-medium text-slate-500">
                                    {est.estimateNumber}
                                  </p>
                                </div>
                                <p className="text-sm font-semibold text-slate-900 leading-tight">
                                  {est.projectName}
                                </p>
                                {est.client && (
                                  <p className="text-xs text-slate-500">
                                    {est.client}
                                  </p>
                                )}
                                <div className="flex items-center justify-between pt-1">
                                  <span className="text-sm font-bold text-amber-600">
                                    {formatCurrency(est.total)}
                                  </span>
                                  {(stage.key === "accepted" || stage.key === "converted") && (
                                    <span className="text-xs text-emerald-600">
                                      {est.convertedProjectName
                                        ? `Project: ${est.convertedProjectName}`
                                        : "Ready to convert"}
                                    </span>
                                  )}
                                </div>
                                {stage.key !== "converted" && stage.key !== "rejected" && est.validUntil && (
                                  <p className="text-xs text-slate-400">
                                    Valid until {est.validUntil}
                                  </p>
                                )}
                              </CardContent>
                            </Card>
                          </Link>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}