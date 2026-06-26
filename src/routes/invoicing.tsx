import { useState, useEffect, useCallback } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";
import { api } from "~/lib/api";
import type {
  InvoiceData,
  InvoiceStatus,
  InvoiceType,
  InvoiceListFilters,
  PaginatedResponse,
} from "~/lib/invoice-types";

export const Route = createFileRoute("/invoicing")({
  component: InvoicingPage,
});

const STATUS_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
  { value: "approved", label: "Approved" },
  { value: "paid", label: "Paid" },
  { value: "overdue", label: "Overdue" },
  { value: "cancelled", label: "Cancelled" },
];

const TYPE_OPTIONS = [
  { value: "", label: "All Types" },
  { value: "standard", label: "Standard AR" },
  { value: "aia", label: "AIA G702/G703" },
];

const STATUS_VARIANTS: Record<InvoiceStatus, "success" | "warning" | "danger" | "info" | "default"> = {
  draft: "default",
  sent: "info",
  approved: "info",
  paid: "success",
  overdue: "danger",
  cancelled: "default",
};

function InvoicingPage() {
  const [invoices, setInvoices] = useState<InvoiceData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState({
    outstanding: 0,
    overdue: 0,
    paidThisMonth: 0,
    inDraft: 0,
  });
  const [filters, setFilters] = useState<InvoiceListFilters>({
    status: "",
    type: "",
    dateFrom: "",
    dateTo: "",
    search: "",
    page: 1,
    limit: 20,
  });
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError(null);

    // Build query params
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.type) params.set("type", filters.type);
    if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters.dateTo) params.set("dateTo", filters.dateTo);
    if (filters.search) params.set("search", filters.search);
    if (filters.page) params.set("page", String(filters.page));
    if (filters.limit) params.set("limit", String(filters.limit));

    const res = await api.get<PaginatedResponse<InvoiceData>>(
      `/api/invoices?${params.toString()}`,
    );

    if (res.ok && res.data) {
      setInvoices(res.data.data);
      setPagination({
        total: res.data.total,
        totalPages: res.data.totalPages,
      });

      // Compute summary from response or from a separate summary endpoint
      // For now, derive from the full dataset
      const allRes = await api.get<PaginatedResponse<InvoiceData>>("/api/invoices?limit=500");
      if (allRes.ok && allRes.data) {
        const all = allRes.data.data;
        setSummary({
          outstanding: all
            .filter((i) => i.status === "sent" || i.status === "approved")
            .reduce((s, i) => s + (i.balanceDue ?? i.total), 0),
          overdue: all
            .filter((i) => i.status === "overdue")
            .reduce((s, i) => s + (i.balanceDue ?? i.total), 0),
          paidThisMonth: all
            .filter((i) => i.status === "paid")
            .reduce((s, i) => s + i.total, 0),
          inDraft: all
            .filter((i) => i.status === "draft")
            .reduce((s, i) => s + i.total, 0),
        });
      }
    } else {
      setError(res.error ?? "Failed to load invoices");
      // Fall back to empty state
      setInvoices([]);
    }

    setLoading(false);
  }, [filters]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Invoicing</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, send, and track invoices and AIA billing documents
          </p>
        </div>
        <Link to="/invoicing/create">
          <Button>+ New Invoice</Button>
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent>
            <p className="text-sm text-slate-500">Outstanding</p>
            <p className="text-2xl font-bold text-slate-900">
              {formatCurrency(summary.outstanding)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-sm text-slate-500">Overdue</p>
            <p className="text-2xl font-bold text-red-600">
              {formatCurrency(summary.overdue)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-sm text-slate-500">Paid This Month</p>
            <p className="text-2xl font-bold text-slate-900">
              {formatCurrency(summary.paidThisMonth)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-sm text-slate-500">In Draft</p>
            <p className="text-2xl font-bold text-slate-900">
              {formatCurrency(summary.inDraft)}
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
                placeholder="Invoice # or project name..."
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
                  setFilters((f) => ({ ...f, status: e.target.value as InvoiceStatus | "", page: 1 }))
                }
                options={STATUS_OPTIONS}
              />
            </div>
            <div className="w-44">
              <Select
                label="Type"
                value={filters.type}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, type: e.target.value as InvoiceType | "", page: 1 }))
                }
                options={TYPE_OPTIONS}
              />
            </div>
            <div className="w-44">
              <Input
                label="From"
                type="date"
                value={filters.dateFrom}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, dateFrom: e.target.value, page: 1 }))
                }
              />
            </div>
            <div className="w-44">
              <Input
                label="To"
                type="date"
                value={filters.dateTo}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, dateTo: e.target.value, page: 1 }))
                }
              />
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setFilters({
                  status: "",
                  type: "",
                  dateFrom: "",
                  dateTo: "",
                  search: "",
                  page: 1,
                  limit: 20,
                })
              }
            >
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Invoice Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              Invoices
              {!loading && (
                <span className="ml-2 text-sm font-normal text-slate-500">
                  ({pagination.total} total)
                </span>
              )}
            </h2>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-300 border-t-amber-600" />
              <span className="ml-3 text-sm text-slate-500">Loading invoices...</span>
            </div>
          ) : error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-8 text-center">
              <p className="text-sm text-red-700">{error}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={fetchInvoices}
              >
                Retry
              </Button>
            </div>
          ) : invoices.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-slate-500">No invoices found</p>
              <Link to="/invoicing/create">
                <Button variant="outline" size="sm" className="mt-3">
                  Create your first invoice
                </Button>
              </Link>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                      <th className="pb-3 pr-4">Invoice</th>
                      <th className="pb-3 pr-4">Type</th>
                      <th className="pb-3 pr-4">Project</th>
                      <th className="pb-3 pr-4 text-right">Amount</th>
                      <th className="pb-3 pr-4">Issue Date</th>
                      <th className="pb-3 pr-4">Due Date</th>
                      <th className="pb-3 pr-4">Status</th>
                      <th className="pb-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr
                        key={inv.id}
                        className="border-b border-slate-100 last:border-0"
                      >
                        <td className="py-3 pr-4 font-medium text-slate-900">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={inv.type === "aia" ? "info" : "default"}
                          >
                            {inv.type === "aia" ? "AIA" : "Standard"}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4 text-slate-600">
                          {inv.projectName ?? "—"}
                        </td>
                        <td className="py-3 pr-4 text-right text-slate-900">
                          {formatCurrency(inv.total)}
                        </td>
                        <td className="py-3 pr-4 text-slate-600">
                          {inv.issueDate}
                        </td>
                        <td className="py-3 pr-4 text-slate-600">
                          {inv.dueDate}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant={STATUS_VARIANTS[inv.status]}>
                            {inv.status}
                          </Badge>
                        </td>
                        <td className="py-3">
                          <Link to={`/invoicing/${inv.id}`}>
                            <Button variant="ghost" size="sm">
                              View
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                  <p className="text-xs text-slate-500">
                    Page {filters.page} of {pagination.totalPages}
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
                      disabled={
                        !filters.page || filters.page >= pagination.totalPages
                      }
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
    </div>
  );
}