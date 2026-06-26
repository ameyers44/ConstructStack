import { useState, useEffect } from "react";
import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { api } from "~/lib/api";
import type { InvoiceData, InvoiceStatus } from "~/lib/invoice-types";

export const Route = createFileRoute("/invoicing/$id")({
  component: InvoiceDetailPage,
});

const STATUS_VARIANTS: Record<InvoiceStatus, "success" | "warning" | "danger" | "info" | "default"> = {
  draft: "default",
  sent: "info",
  approved: "info",
  paid: "success",
  overdue: "danger",
  cancelled: "default",
};

function InvoiceDetailPage() {
  const { id } = useParams({ from: "/invoicing/$id" });
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const fetchInvoice = async () => {
      setLoading(true);
      setError(null);
      const res = await api.get<InvoiceData>(`/api/invoices/${id}`);
      if (res.ok && res.data) {
        setInvoice(res.data);
      } else {
        setError(res.error ?? "Failed to load invoice");
      }
      setLoading(false);
    };
    fetchInvoice();
  }, [id]);

  const updateStatus = async (newStatus: InvoiceStatus) => {
    if (!invoice?.id) return;
    setUpdating(true);
    const res = await api.patch<InvoiceData>(`/api/invoices/${invoice.id}`, {
      status: newStatus,
    });
    if (res.ok && res.data) {
      setInvoice(res.data);
    }
    setUpdating(false);
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-300 border-t-amber-600" />
        <span className="ml-3 text-sm text-slate-500">Loading invoice...</span>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="space-y-6">
        <Link to="/invoicing">
          <Button variant="ghost">&larr; Back to Invoices</Button>
        </Link>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-red-700">
              {error ?? "Invoice not found"}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const lineItems = invoice.type === "aia"
    ? invoice.scheduleOfValues
    : invoice.lineItems;

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link to="/invoicing">
        <Button variant="ghost" size="sm">&larr; Back to Invoices</Button>
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">
              {invoice.invoiceNumber}
            </h1>
            <Badge variant={invoice.type === "aia" ? "info" : "default"}>
              {invoice.type === "aia" ? "AIA G702/G703" : "Standard AR"}
            </Badge>
            <Badge variant={STATUS_VARIANTS[invoice.status]}>
              {invoice.status}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Project: {invoice.projectName ?? "—"}
            {invoice.applicationNumber &&
              ` · Application #${invoice.applicationNumber}`}
          </p>
        </div>

        {/* Status actions */}
        <div className="flex gap-2">
          {invoice.status === "draft" && (
            <Button onClick={() => updateStatus("sent")} disabled={updating}>
              {updating ? "Sending..." : "Send Invoice"}
            </Button>
          )}
          {invoice.status === "sent" && (
            <>
              <Button
                variant="outline"
                onClick={() => updateStatus("approved")}
                disabled={updating}
              >
                Approve
              </Button>
              <Button
                variant="danger"
                onClick={() => updateStatus("cancelled")}
                disabled={updating}
              >
                Cancel
              </Button>
            </>
          )}
          {invoice.status === "approved" && (
            <Button
              variant="success"
              onClick={() => updateStatus("paid")}
              disabled={updating}
            >
              Mark Paid
            </Button>
          )}
        </div>
      </div>

      {/* Financial Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent>
            <p className="text-sm text-slate-500">Total Amount</p>
            <p className="text-2xl font-bold text-slate-900">
              {formatCurrency(invoice.total)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-sm text-slate-500">Amount Paid</p>
            <p className="text-2xl font-bold text-emerald-600">
              {formatCurrency(invoice.amountPaid ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-sm text-slate-500">Balance Due</p>
            <p className="text-2xl font-bold text-amber-600">
              {formatCurrency(invoice.balanceDue ?? invoice.total)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-sm text-slate-500">Due Date</p>
            <p className="text-2xl font-bold text-slate-900">
              {invoice.dueDate}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* AIA-specific fields */}
      {invoice.type === "aia" && invoice.contractSum && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">
              AIA Application Details
            </h2>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-500">Contract Sum</p>
                <p className="text-lg font-semibold text-slate-900">
                  {formatCurrency(invoice.contractSum)}
                </p>
              </div>
              {invoice.previousCompletedTotal !== undefined && (
                <div>
                  <p className="text-xs text-slate-500">Previous Completed</p>
                  <p className="text-lg font-semibold text-slate-900">
                    {formatCurrency(invoice.previousCompletedTotal)}
                  </p>
                </div>
              )}
              {invoice.thisPeriodTotal !== undefined && (
                <div>
                  <p className="text-xs text-slate-500">This Period</p>
                  <p className="text-lg font-semibold text-slate-900">
                    {formatCurrency(invoice.thisPeriodTotal)}
                  </p>
                </div>
              )}
              {invoice.totalCompletedNet !== undefined && (
                <div>
                  <p className="text-xs text-slate-500">Total Completed (Net)</p>
                  <p className="text-lg font-semibold text-slate-900">
                    {formatCurrency(invoice.totalCompletedNet)}
                  </p>
                </div>
              )}
              {invoice.retentionPercent !== undefined && (
                <div>
                  <p className="text-xs text-slate-500">
                    Retention ({invoice.retentionPercent}%)
                  </p>
                  <p className="text-lg font-semibold text-slate-900">
                    {formatCurrency(invoice.retentionAmount ?? 0)}
                  </p>
                </div>
              )}
              {invoice.netDue !== undefined && (
                <div>
                  <p className="text-xs text-slate-500">Net Due</p>
                  <p className="text-lg font-semibold text-amber-600">
                    {formatCurrency(invoice.netDue)}
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Line Items / Schedule of Values */}
      {lineItems && lineItems.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">
              {invoice.type === "aia"
                ? "Schedule of Values"
                : "Line Items"}
            </h2>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-4">Description</th>
                    <th className="pb-3 pr-4 text-right">Qty</th>
                    <th className="pb-3 pr-4 text-right">Unit Price</th>
                    {invoice.type === "aia" && (
                      <>
                        <th className="pb-3 pr-4 text-right">Previous</th>
                        <th className="pb-3 pr-4 text-right">This Period</th>
                        <th className="pb-3 pr-4 text-right">Remaining</th>
                      </>
                    )}
                    <th className="pb-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((item, i) => (
                    <tr
                      key={i}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="py-3 pr-4 text-slate-900">
                        {item.description}
                      </td>
                      <td className="py-3 pr-4 text-right text-slate-900">
                        {item.quantity}
                      </td>
                      <td className="py-3 pr-4 text-right text-slate-900">
                        {formatCurrency(item.unitPrice)}
                      </td>
                      {invoice.type === "aia" && (
                        <>
                          <td className="py-3 pr-4 text-right text-slate-900">
                            {item.previousCompleted !== undefined
                              ? formatCurrency(item.previousCompleted)
                              : "—"}
                          </td>
                          <td className="py-3 pr-4 text-right text-slate-900">
                            {item.thisPeriod !== undefined
                              ? formatCurrency(item.thisPeriod)
                              : "—"}
                          </td>
                          <td className="py-3 pr-4 text-right text-slate-900">
                            {item.remaining !== undefined
                              ? formatCurrency(item.remaining)
                              : "—"}
                          </td>
                        </>
                      )}
                      <td className="py-3 text-right font-medium text-slate-900">
                        {formatCurrency(item.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 font-semibold">
                    <td className="py-3 pr-4 text-slate-900">Total</td>
                    <td className="py-3 pr-4" />
                    <td className="py-3 pr-4" />
                    {invoice.type === "aia" && (
                      <>
                        <td className="py-3 pr-4" />
                        <td className="py-3 pr-4" />
                        <td className="py-3 pr-4" />
                      </>
                    )}
                    <td className="py-3 text-right text-slate-900">
                      {formatCurrency(invoice.total)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Notes */}
      {invoice.notes && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Notes</h2>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm text-slate-700">
              {invoice.notes}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}