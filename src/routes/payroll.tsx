import { useState, useEffect, useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { api } from "~/lib/api";
import type {
  PayrollRun,
  PayrollRunStatus,
  PayrollReport,
  PayrollEmployeeBreakdown,
  PayrollFilters,
  PaginatedResponse,
} from "~/lib/payroll-types";
import { formatCurrency, formatHours } from "~/lib/payroll-types";

export const Route = createFileRoute("/payroll")({
  component: PayrollPage,
});

const STATUS_VARIANTS: Record<PayrollRunStatus, "success" | "default" | "warning" | "danger" | "info"> = {
  draft: "warning",
  finalized: "success",
};

function getDefaultPeriodStart(): string {
  const d = new Date();
  if (d.getDate() <= 15) {
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
  }
  return new Date(d.getFullYear(), d.getMonth(), 16).toISOString().slice(0, 10);
}

function getDefaultPeriodEnd(): string {
  const d = new Date();
  if (d.getDate() <= 15) {
    return new Date(d.getFullYear(), d.getMonth(), 15).toISOString().slice(0, 10);
  }
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
}

function PayrollPage() {
  // ── History state ─────────────────────────────────────────
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters] = useState<PayrollFilters>({ page: 1, limit: 20 });
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  // ── Run payroll form state ────────────────────────────────
  const [showRunForm, setShowRunForm] = useState(false);
  const [periodStart, setPeriodStart] = useState(getDefaultPeriodStart());
  const [periodEnd, setPeriodEnd] = useState(getDefaultPeriodEnd());
  const [payDate, setPayDate] = useState("");
  const [report, setReport] = useState<PayrollReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [finalizing, setFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState<string | null>(null);

  // ── Expanded payroll ─────────────────────────────────────
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedReport, setExpandedReport] = useState<PayrollReport | null>(null);
  const [expandedLoading, setExpandedLoading] = useState(false);

  // ── Summary ──────────────────────────────────────────────
  const [summary, setSummary] = useState({
    currentPeriod: "",
    grossPay: 0,
    employeeCount: 0,
    lastRun: "",
  });

  const fetchRuns = useCallback(async () => {
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    if (filters.page) params.set("page", String(filters.page));
    if (filters.limit) params.set("limit", String(filters.limit));

    const res = await api.get<PaginatedResponse<PayrollRun>>(
      `/api/payroll/runs?${params.toString()}`,
    );

    if (res.ok && res.data) {
      setRuns(res.data.data);
      setPagination({ total: res.data.total, totalPages: res.data.totalPages });
    } else {
      setError(res.error ?? "Failed to load payroll runs");
      setRuns([]);
    }
    setLoading(false);
  }, [filters]);

  const fetchSummary = useCallback(async () => {
    // Try to get current period info
    const res = await api.get<{ periodStart: string; periodEnd: string }>(
      "/api/payroll/current-period",
    );
    if (res.ok && res.data) {
      const fmt = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
      setSummary((prev) => ({
        ...prev,
        currentPeriod: `${fmt(res.data!.periodStart)}\u2013${fmt(res.data!.periodEnd)}`,
      }));
    }
  }, []);

  useEffect(() => {
    fetchRuns();
    fetchSummary();

    // Set summary from runs data once loaded
  }, [fetchRuns, fetchSummary]);

  // Update summary from runs after they load
  useEffect(() => {
    if (runs.length > 0) {
      const lastFinalized = runs.find((r) => r.status === "finalized");
      if (lastFinalized) {
        const fmt = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
        setSummary((prev) => ({
          ...prev,
          grossPay: lastFinalized!.grossPay,
          employeeCount: lastFinalized!.employeeCount,
          lastRun: fmt(lastFinalized!.payDate),
        }));
      }

      // Current period from the latest run's period
      if (runs.length > 0 && !summary.currentPeriod) {
        // Compute from current date
        setSummary((prev) => ({
          ...prev,
          currentPeriod: `${new Date().toLocaleDateString("en-US", { month: "short" })} 1\u201315`,
        }));
      }
    }
  }, [runs]);

  // ── Generate Report Preview ──────────────────────────────

  const handleGenerateReport = async () => {
    if (!periodStart || !periodEnd) {
      setReportError("Period start and end are required");
      return;
    }
    setReportLoading(true);
    setReportError(null);
    setReport(null);

    const res = await api.post<PayrollReport>("/api/payroll/report", {
      periodStart,
      periodEnd,
    });

    if (res.ok && res.data) {
      setReport(res.data);
    } else {
      setReportError(res.error ?? "Failed to generate payroll report");
    }
    setReportLoading(false);
  };

  // ── Finalize Payroll ─────────────────────────────────────

  const handleFinalize = async () => {
    if (!report || !payDate) {
      setFinalizeError("Pay date is required to finalize");
      return;
    }
    setFinalizing(true);
    setFinalizeError(null);

    const res = await api.post<PayrollRun>("/api/payroll/finalize", {
      periodStart: report.periodStart,
      periodEnd: report.periodEnd,
      payDate,
      grossPay: report.grossPay,
      employerTaxes: report.employerTaxes,
      netPay: report.totalPay,
      employeeCount: report.employeeCount,
    });

    if (res.ok && res.data) {
      setRuns((prev) => [res.data!, ...prev]);
      setShowRunForm(false);
      setReport(null);
      setPeriodStart(getDefaultPeriodStart());
      setPeriodEnd(getDefaultPeriodEnd());
      setPayDate("");
    } else {
      setFinalizeError(res.error ?? "Failed to finalize payroll");
    }
    setFinalizing(false);
  };

  // ── Expand payroll to see employee breakdown ─────────────

  const handleExpand = async (run: PayrollRun) => {
    if (expandedId === run.id) {
      setExpandedId(null);
      setExpandedReport(null);
      return;
    }
    setExpandedId(run.id ?? null);
    setExpandedLoading(true);
    setExpandedReport(null);

    const res = await api.post<PayrollReport>("/api/payroll/report", {
      periodStart: run.periodStart,
      periodEnd: run.periodEnd,
    });

    if (res.ok && res.data) {
      setExpandedReport(res.data);
    }
    setExpandedLoading(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Payroll</h1>
          <p className="mt-1 text-sm text-slate-500">
            Process payroll, manage pay rates, and run reports
          </p>
        </div>
        <Button onClick={() => setShowRunForm(!showRunForm)}>
          {showRunForm ? "Cancel" : "Run Payroll"}
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">Current Period</p>
            <p className="text-2xl font-bold text-slate-900">
              {summary.currentPeriod || "\u2014"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">Gross Pay</p>
            <p className="text-2xl font-bold text-slate-900">
              {summary.grossPay > 0 ? formatCurrency(summary.grossPay) : "\u2014"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">Employees</p>
            <p className="text-2xl font-bold text-slate-900">
              {summary.employeeCount > 0 ? summary.employeeCount : "\u2014"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">Last Run</p>
            <p className="text-2xl font-bold text-slate-900">
              {summary.lastRun || "\u2014"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Run Payroll Form */}
      {showRunForm && (
        <Card className="border-amber-300 bg-amber-50">
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">
              Run Payroll
            </h2>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Date Range Selection */}
            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Period Start"
                type="date"
                required
                value={periodStart}
                onChange={(e) => {
                  setPeriodStart(e.target.value);
                  setReport(null);
                }}
              />
              <Input
                label="Period End"
                type="date"
                required
                value={periodEnd}
                onChange={(e) => {
                  setPeriodEnd(e.target.value);
                  setReport(null);
                }}
              />
              <div className="flex items-end">
                <Button
                  onClick={handleGenerateReport}
                  disabled={reportLoading}
                  className="w-full"
                >
                  {reportLoading ? (
                    <span className="flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      Previewing...
                    </span>
                  ) : (
                    "Preview Payroll"
                  )}
                </Button>
              </div>
            </div>

            {/* Report Error */}
            {reportError && (
              <p className="text-sm text-red-700">{reportError}</p>
            )}

            {/* Report Preview */}
            {report && (
              <>
                {/* Summary */}
                <div className="grid gap-4 sm:grid-cols-4">
                  <div className="rounded-lg bg-white px-4 py-3 text-center shadow-sm">
                    <p className="text-xs text-slate-500">Employees</p>
                    <p className="text-xl font-bold text-slate-900">{report.employeeCount}</p>
                  </div>
                  <div className="rounded-lg bg-white px-4 py-3 text-center shadow-sm">
                    <p className="text-xs text-slate-500">Regular Hours</p>
                    <p className="text-xl font-bold text-slate-900">{formatHours(report.totalRegularHours)}</p>
                  </div>
                  <div className="rounded-lg bg-white px-4 py-3 text-center shadow-sm">
                    <p className="text-xs text-slate-500">Overtime</p>
                    <p className="text-xl font-bold text-amber-600">{formatHours(report.totalOvertimeHours)}</p>
                  </div>
                  <div className="rounded-lg bg-white px-4 py-3 text-center shadow-sm">
                    <p className="text-xs text-slate-500">Gross Pay</p>
                    <p className="text-xl font-bold text-slate-900">{formatCurrency(report.grossPay)}</p>
                  </div>
                </div>

                {/* Employee Breakdown Table */}
                <div className="overflow-x-auto rounded-lg bg-white shadow-sm">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-3">Employee</th>
                        <th className="px-4 py-3 text-right">Regular</th>
                        <th className="px-4 py-3 text-right">OT</th>
                        <th className="px-4 py-3 text-right">Gross Pay</th>
                        <th className="px-4 py-3 text-right">Burden</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.employees.map((emp) => (
                        <tr key={emp.employeeId} className="border-b border-slate-100 last:border-0">
                          <td className="px-4 py-2.5 font-medium text-slate-900">
                            {emp.employeeName}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-600">
                            {formatHours(emp.regularHours)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {emp.overtimeHours > 0 ? (
                              <span className="font-medium text-amber-600">
                                {formatHours(emp.overtimeHours)}
                              </span>
                            ) : (
                              <span className="text-slate-400">\u2014</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-medium text-slate-900">
                            {formatCurrency(emp.grossPay)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {emp.employerBurden ? (
                              <span className="text-slate-600">{formatCurrency(emp.employerBurden)}</span>
                            ) : (
                              <span className="text-slate-400">\u2014</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-slate-200 font-semibold">
                        <td className="px-4 py-3 text-slate-900" colSpan={3}>
                          Total ({report.employeeCount} employees)
                        </td>
                        <td className="px-4 py-3 text-right text-amber-700">
                          {formatCurrency(report.grossPay)}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-700">
                          {formatCurrency(report.employerTaxes)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Finalize Section */}
                <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg bg-white p-4 shadow-sm">
                  <div className="min-w-[200px]">
                    <Input
                      label="Pay Date"
                      type="date"
                      required
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                    />
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Total Net Pay</p>
                      <p className="text-lg font-bold text-slate-900">
                        {formatCurrency(report.totalPay)}
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      onClick={handleFinalize}
                      disabled={finalizing || !payDate}
                    >
                      {finalizing ? (
                        <span className="flex items-center gap-2">
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          Finalizing...
                        </span>
                      ) : (
                        "Finalize Payroll"
                      )}
                    </Button>
                  </div>
                </div>

                {/* Finalize Error */}
                {finalizeError && (
                  <p className="text-sm text-red-700">{finalizeError}</p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Payroll History */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-slate-900">
            Payroll History ({pagination.total})
          </h2>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-300 border-t-amber-600" />
              <span className="ml-3 text-sm text-slate-500">Loading payroll history...</span>
            </div>
          ) : error ? (
            <div className="py-12 text-center">
              <p className="text-sm text-red-700">{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={fetchRuns}>
                Retry
              </Button>
            </div>
          ) : runs.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-slate-500">No payroll runs yet</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => setShowRunForm(true)}>
                Run your first payroll
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                      <th className="pb-3 pr-4">Period</th>
                      <th className="pb-3 pr-4">Pay Date</th>
                      <th className="pb-3 pr-4 text-right">Gross Pay</th>
                      <th className="pb-3 pr-4 text-right">Net Pay</th>
                      <th className="pb-3 pr-4 text-right">Employees</th>
                      <th className="pb-3 pr-4">Status</th>
                      <th className="pb-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {runs.map((run) => {
                      const fmt = (d: string) =>
                        new Date(d).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        });
                      const periodLabel = `${fmt(run.periodStart)}\u2013${fmt(run.periodEnd)}`;

                      return (
                        <tr key={run.id} className="border-b border-slate-100 last:border-0">
                          <td className="py-3 pr-4 font-medium text-slate-900">
                            {periodLabel}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">{fmt(run.payDate)}</td>
                          <td className="py-3 pr-4 text-right text-slate-900">
                            {formatCurrency(run.grossPay)}
                          </td>
                          <td className="py-3 pr-4 text-right text-slate-900">
                            {formatCurrency(run.netPay)}
                          </td>
                          <td className="py-3 pr-4 text-right text-slate-600">
                            {run.employeeCount}
                          </td>
                          <td className="py-3 pr-4">
                            <Badge variant={STATUS_VARIANTS[run.status]}>
                              {run.status}
                            </Badge>
                          </td>
                          <td className="py-3">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleExpand(run)}
                            >
                              {expandedId === run.id ? "Collapse" : "Details"}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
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
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!filters.page || filters.page >= pagination.totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}

              {/* Expanded Employee Breakdown */}
              {expandedId && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <h3 className="mb-3 text-sm font-semibold text-slate-900">
                    Employee Breakdown
                  </h3>
                  {expandedLoading ? (
                    <div className="flex items-center justify-center py-6">
                      <div className="h-5 w-5 animate-spin rounded-full border-3 border-slate-300 border-t-amber-600" />
                      <span className="ml-2 text-sm text-slate-500">Loading breakdown...</span>
                    </div>
                  ) : expandedReport ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                            <th className="pb-2 pr-4">Employee</th>
                            <th className="pb-2 pr-4 text-right">Regular</th>
                            <th className="pb-2 pr-4 text-right">OT</th>
                            <th className="pb-2 pr-4 text-right">Gross</th>
                            <th className="pb-2 pr-4 text-right">Deductions</th>
                            <th className="pb-2 text-right">Net</th>
                          </tr>
                        </thead>
                        <tbody>
                          {expandedReport.employees.map((emp) => (
                            <tr key={emp.employeeId} className="border-b border-slate-100 last:border-0">
                              <td className="py-2 pr-4 font-medium text-slate-900">
                                {emp.employeeName}
                              </td>
                              <td className="py-2 pr-4 text-right text-slate-600">
                                {formatHours(emp.regularHours)}
                              </td>
                              <td className="py-2 pr-4 text-right">
                                {emp.overtimeHours > 0 ? (
                                  <span className="font-medium text-amber-600">
                                    {formatHours(emp.overtimeHours)}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">\u2014</span>
                                )}
                              </td>
                              <td className="py-2 pr-4 text-right font-medium text-slate-900">
                                {formatCurrency(emp.grossPay)}
                              </td>
                              <td className="py-2 pr-4 text-right">
                                {emp.deductions ? (
                                  <span className="text-red-600">{formatCurrency(emp.deductions)}</span>
                                ) : (
                                  <span className="text-slate-400">\u2014</span>
                                )}
                              </td>
                              <td className="py-2 text-right font-medium text-slate-900">
                                {emp.netPay ? formatCurrency(emp.netPay) : "\u2014"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-slate-200 font-semibold">
                            <td className="pt-2 pr-4 text-slate-900">Total</td>
                            <td className="pt-2 pr-4 text-right text-slate-900">
                              {formatHours(expandedReport.totalRegularHours)}
                            </td>
                            <td className="pt-2 pr-4 text-right text-amber-600">
                              {formatHours(expandedReport.totalOvertimeHours)}
                            </td>
                            <td className="pt-2 pr-4 text-right text-slate-900">
                              {formatCurrency(expandedReport.grossPay)}
                            </td>
                            <td className="pt-2 pr-4 text-right" />
                            <td className="pt-2 text-right text-slate-900">
                              {formatCurrency(expandedReport.totalPay)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  ) : (
                    <p className="py-4 text-center text-sm text-slate-500">
                      Unable to load breakdown
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}