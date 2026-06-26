import { useState, useEffect, useCallback } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";
import { api } from "~/lib/api";
import type {
  EmployeeData,
  EmployeeStatus,
  EmployeeFilters,
  HRDocument,
  DocStatus,
  PaginatedResponse,
} from "~/lib/hr-types";
import { EMPLOYEE_STATUS_VARIANTS, computeDocStatus, DOC_STATUS_VARIANTS, getDaysUntilExpiry, formatPayRate } from "~/lib/hr-types";

export const Route = createFileRoute("/hr")({
  component: HRPage,
});

const STATUS_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "active", label: "Active" },
  { value: "on-leave", label: "On Leave" },
  { value: "terminated", label: "Terminated" },
  { value: "inactive", label: "Inactive" },
];

const ROLE_OPTIONS = [
  { value: "", label: "All Roles" },
  { value: "admin", label: "Admin" },
  { value: "manager", label: "Manager" },
  { value: "foreman", label: "Foreman" },
  { value: "carpenter", label: "Carpenter" },
  { value: "electrician", label: "Electrician" },
  { value: "plumber", label: "Plumber" },
  { value: "laborer", label: "Laborer" },
  { value: "engineer", label: "Engineer" },
  { value: "safety", label: "Safety" },
  { value: "other", label: "Other" },
];

const DOC_TYPE_COLORS: Record<string, "success" | "warning" | "danger" | "info" | "default"> = {
  "W-4": "info",
  "I-9": "info",
  "OSHA 30": "warning",
  "Driver's License": "default",
  "DOT Medical": "danger",
  "Certification": "success",
};

function HRPage() {
  const [employees, setEmployees] = useState<EmployeeData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<EmployeeFilters>({
    search: "",
    status: "",
    role: "",
    page: 1,
    limit: 50,
  });
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  // Documents
  const [documents, setDocuments] = useState<HRDocument[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);

  // Summary
  const [summary, setSummary] = useState({
    total: 0,
    onSite: 0,
    pendingDocs: 0,
    expiringCerts: 0,
  });

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    if (filters.search) params.set("search", filters.search);
    if (filters.status) params.set("status", filters.status);
    if (filters.role) params.set("role", filters.role);
    if (filters.page) params.set("page", String(filters.page));
    if (filters.limit) params.set("limit", String(filters.limit));

    const res = await api.get<PaginatedResponse<EmployeeData>>(
      `/api/employees?${params.toString()}`,
    );

    if (res.ok && res.data) {
      setEmployees(res.data.data);
      setPagination({
        total: res.data.total,
        totalPages: res.data.totalPages,
      });
      setSummary((prev) => ({ ...prev, total: res.data!.total }));
    } else {
      setError(res.error ?? "Failed to load employees");
      setEmployees([]);
    }

    setLoading(false);
  }, [filters]);

  const fetchDocuments = useCallback(async () => {
    setDocsLoading(true);
    const res = await api.get<PaginatedResponse<HRDocument>>(
      "/api/hr/documents?limit=100",
    );

    if (res.ok && res.data) {
      const docs = res.data.data;
      setDocuments(docs);

      // Compute summary from docs with computed status
      const pending = docs.filter(
        (d) => computeDocStatus(d.expiryDate) === "pending" || d.status === "pending",
      ).length;
      const expiring = docs.filter(
        (d) => computeDocStatus(d.expiryDate) === "expiring-soon" || d.status === "expiring-soon",
      ).length;
      const expired = docs.filter(
        (d) => computeDocStatus(d.expiryDate) === "expired" || d.status === "expired",
      ).length;

      setSummary((prev) => ({
        ...prev,
        pendingDocs: pending,
        expiringCerts: expiring + expired,
      }));
    }

    setDocsLoading(false);
  }, []);

  useEffect(() => {
    fetchEmployees();
    fetchDocuments();
  }, [fetchEmployees, fetchDocuments]);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Human Resources</h1>
          <p className="mt-1 text-sm text-slate-500">
            Employee records, onboarding documents, and compliance
          </p>
        </div>
        <Link to="/hr/create">
          <Button>+ Add Employee</Button>
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">Total Employees</p>
            <p className="text-2xl font-bold text-slate-900">{summary.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">Active</p>
            <p className="text-2xl font-bold text-emerald-600">
              {employees.filter((e) => e.status === "active").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">Pending Documents</p>
            <p className="text-2xl font-bold text-amber-600">{summary.pendingDocs}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">Expiring / Expired</p>
            <p className="text-2xl font-bold text-red-600">{summary.expiringCerts}</p>
          </CardContent>
        </Card>
      </div>

      {/* Employee Directory */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-slate-900">
            Employee Directory ({pagination.total})
          </h2>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[200px] flex-1">
              <Input
                label="Search"
                type="text"
                placeholder="Name, email, department..."
                value={filters.search}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))
                }
              />
            </div>
            <div className="w-40">
              <Select
                label="Status"
                value={filters.status}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, status: e.target.value as EmployeeStatus | "", page: 1 }))
                }
                options={STATUS_OPTIONS}
              />
            </div>
            <div className="w-40">
              <Select
                label="Role"
                value={filters.role}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, role: e.target.value as string, page: 1 }))
                }
                options={ROLE_OPTIONS}
              />
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setFilters({ search: "", status: "", role: "", page: 1, limit: 50 })
              }
            >
              Clear
            </Button>
          </div>

          {/* Employee Table */}
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-300 border-t-amber-600" />
              <span className="ml-3 text-sm text-slate-500">Loading employees...</span>
            </div>
          ) : error ? (
            <div className="py-12 text-center">
              <p className="text-sm text-red-700">{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={fetchEmployees}>
                Retry
              </Button>
            </div>
          ) : employees.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-slate-500">No employees found</p>
              <Link to="/hr/create">
                <Button variant="outline" size="sm" className="mt-3">
                  Add your first employee
                </Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                      <th className="pb-3 pr-4">Name</th>
                      <th className="pb-3 pr-4">Role</th>
                      <th className="pb-3 pr-4">Department</th>
                      <th className="pb-3 pr-4">Pay Rate</th>
                      <th className="pb-3 pr-4">Status</th>
                      <th className="pb-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {employees.map((emp) => (
                      <Link
                        key={emp.id}
                        to={`/hr/${emp.id}`}
                        className="block border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors"
                      >
                        <tr className="cursor-pointer">
                          <td className="py-3 pr-4 font-medium text-slate-900">
                            {emp.firstName} {emp.lastName}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">{emp.role}</td>
                          <td className="py-3 pr-4 text-slate-600">
                            {emp.department ?? "\u2014"}
                          </td>
                          <td className="py-3 pr-4 text-slate-900">
                            {formatPayRate(emp.payType, emp.payRate)}
                          </td>
                          <td className="py-3 pr-4">
                            <Badge variant={EMPLOYEE_STATUS_VARIANTS[emp.status]}>
                              {emp.status}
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
        </CardContent>
      </Card>

      {/* Document Management */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              Required Documents ({documents.length})
            </h2>
          </div>
        </CardHeader>
        <CardContent>
          {docsLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-5 w-5 animate-spin rounded-full border-3 border-slate-300 border-t-amber-600" />
              <span className="ml-2 text-sm text-slate-500">Loading documents...</span>
            </div>
          ) : documents.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No documents on file
            </p>
          ) : (
            <div className="space-y-3">
              {documents.slice(0, 10).map((doc) => {
                const status = computeDocStatus(doc.expiryDate);
                const daysLeft = getDaysUntilExpiry(doc.expiryDate);

                return (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between border-b border-slate-100 pb-3 last:border-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3">
                      {/* Document type icon */}
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                          status === "expired"
                            ? "bg-red-100"
                            : status === "expiring-soon"
                              ? "bg-amber-100"
                              : "bg-emerald-100"
                        }`}
                      >
                        <svg
                          className={`h-5 w-5 ${
                            status === "expired"
                              ? "text-red-600"
                              : status === "expiring-soon"
                                ? "text-amber-600"
                                : "text-emerald-600"
                          }`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                          />
                        </svg>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {doc.documentType}
                          {doc.employeeName && (
                            <span className="text-xs text-slate-400 ml-1.5">
                              &middot; {doc.employeeName}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">
                          {doc.fileName}
                          {daysLeft !== null && (
                            <span className="ml-1.5">
                              &middot;{" "}
                              {daysLeft < 0
                                ? `Expired ${Math.abs(daysLeft)}d ago`
                                : daysLeft === 0
                                  ? "Expires today"
                                  : `${daysLeft}d remaining`}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    <Badge variant={DOC_STATUS_VARIANTS[status]}>
                      {status === "expiring-soon"
                        ? `${daysLeft}d`
                        : status}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}