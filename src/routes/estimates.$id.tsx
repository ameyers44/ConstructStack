import { useState, useEffect } from "react";
import { createFileRoute, Link, useParams, useNavigate } from "@tanstack/react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { api } from "~/lib/api";
import type { EstimateData, EstimateStatus, EstimateLineItem } from "~/lib/estimate-types";

export const Route = createFileRoute("/estimates/$id")({
  component: EstimateDetailPage,
});

const STATUS_VARIANTS: Record<EstimateStatus, "success" | "warning" | "danger" | "info" | "default"> = {
  draft: "default",
  sent: "info",
  accepted: "success",
  rejected: "danger",
  converted: "info",
};

const COST_TYPE_VARIANTS: Record<string, "success" | "warning" | "danger" | "info" | "default"> = {
  labor: "info",
  material: "default",
  equipment: "warning",
  subcontract: "info",
  other: "default",
};

function formatCurrency(val: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);
}

function EstimateDetailPage() {
  const { id } = useParams({ from: "/estimates/$id" });
  const navigate = useNavigate();
  const [estimate, setEstimate] = useState<EstimateData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [convertError, setConvertError] = useState<string | null>(null);

  useEffect(() => {
    const fetchEstimate = async () => {
      setLoading(true);
      setError(null);
      const res = await api.get<EstimateData>(`/api/estimates/${id}`);
      if (res.ok && res.data) {
        setEstimate(res.data);
      } else {
        setError(res.error ?? "Failed to load estimate");
      }
      setLoading(false);
    };
    fetchEstimate();
  }, [id]);

  const updateStatus = async (newStatus: EstimateStatus) => {
    if (!estimate?.id) return;
    setUpdating(true);
    setConvertError(null);
    const res = await api.patch<EstimateData>(`/api/estimates/${estimate.id}`, {
      status: newStatus,
    });
    if (res.ok && res.data) {
      setEstimate(res.data);
    } else {
      setConvertError(res.error ?? "Failed to update estimate");
    }
    setUpdating(false);
  };

  const handleConvert = async () => {
    if (!estimate?.id) return;
    setUpdating(true);
    setConvertError(null);
    const res = await api.post<{ projectId: string; projectName: string }>(
      `/api/estimates/${estimate.id}/convert`,
    );
    if (res.ok && res.data) {
      setEstimate((prev) =>
        prev
          ? {
              ...prev,
              status: "converted" as EstimateStatus,
              convertedProjectId: res.data!.projectId,
              convertedProjectName: res.data!.projectName,
            }
          : prev,
      );
    } else {
      setConvertError(res.error ?? "Failed to convert estimate to project");
    }
    setUpdating(false);
  };

  const handleDelete = async () => {
    if (!estimate?.id || !window.confirm("Are you sure you want to delete this estimate?")) return;
    setUpdating(true);
    const res = await api.delete(`/api/estimates/${estimate.id}`);
    if (res.ok) {
      navigate({ to: "/estimates" });
    } else {
      setConvertError(res.error ?? "Failed to delete estimate");
    }
    setUpdating(false);
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-300 border-t-amber-600" />
        <span className="ml-3 text-sm text-slate-500">Loading estimate...</span>
      </div>
    );
  }

  // Error state
  if (error || !estimate) {
    return (
      <div className="space-y-6">
        <Link to="/estimates">
          <Button variant="ghost">&larr; Back to Estimates</Button>
        </Link>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-red-700">{error ?? "Estimate not found"}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const lineItems = estimate.lineItems ?? [];

  // Compute cost breakdown by type
  const costBreakdown = lineItems.reduce(
    (acc, item) => {
      const type = item.costType ?? "other";
      acc[type] = (acc[type] || 0) + item.amount;
      return acc;
    },
    {} as Record<string, number>,
  );

  const costTypeOrder = ["labor", "material", "equipment", "subcontract", "other"];

  const nextActions = (() => {
    switch (estimate.status) {
      case "draft":
        return [{ label: "Send to Client", action: () => updateStatus("sent"), variant: "primary" as const }];
      case "sent":
        return [
          { label: "Mark Accepted", action: () => updateStatus("accepted"), variant: "primary" as const },
          { label: "Mark Rejected", action: () => updateStatus("rejected"), variant: "outline" as const },
        ];
      case "accepted":
        return [{ label: "Convert to Project", action: handleConvert, variant: "primary" as const }];
      default:
        return [];
    }
  })();

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link to="/estimates">
        <Button variant="ghost" size="sm">&larr; Back to Estimates</Button>
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">
              {estimate.estimateNumber}
            </h1>
            <Badge variant={STATUS_VARIANTS[estimate.status]}>
              {estimate.status}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {estimate.projectName}
            {estimate.client ? ` · ${estimate.client}` : ""}
            {estimate.location ? ` · ${estimate.location}` : ""}
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {nextActions.map((action) => (
            <Button
              key={action.label}
              variant={action.variant}
              size="sm"
              onClick={action.action}
              disabled={updating}
            >
              {updating ? (
                <span className="flex items-center gap-1">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Updating...
                </span>
              ) : (
                action.label
              )}
            </Button>
          ))}

          {/* Delete (only for draft/sent/rejected) */}
          {(estimate.status === "draft" || estimate.status === "rejected") && (
            <Button
              variant="danger"
              size="sm"
              onClick={handleDelete}
              disabled={updating}
            >
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* Error banner */}
      {convertError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {convertError}
        </div>
      )}

      {/* Converted notice */}
      {estimate.status === "converted" && estimate.convertedProjectName && (
        <Card className="border-emerald-300 bg-emerald-50">
          <CardContent className="flex items-center gap-3 py-4">
            <svg className="h-6 w-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <p className="text-sm font-medium text-emerald-800">
                Converted to project
              </p>
              <Link
                to={`/projects/${estimate.convertedProjectId}`}
                className="text-sm font-medium text-emerald-700 underline hover:text-emerald-800"
              >
                {estimate.convertedProjectName}
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Financial Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="py-4 text-center">
            <p className="text-xs text-slate-500">Subtotal</p>
            <p className="text-lg font-bold text-slate-900">{formatCurrency(estimate.subtotal)}</p>
          </CardContent>
        </Card>
        {estimate.markupPercent !== undefined && estimate.markupAmount !== undefined && (
          <Card>
            <CardContent className="py-4 text-center">
              <p className="text-xs text-slate-500">Markup ({estimate.markupPercent}%)</p>
              <p className="text-lg font-bold text-slate-900">{formatCurrency(estimate.markupAmount)}</p>
            </CardContent>
          </Card>
        )}
        {estimate.taxPercent !== undefined && estimate.taxAmount !== undefined && (
          <Card>
            <CardContent className="py-4 text-center">
              <p className="text-xs text-slate-500">Tax ({estimate.taxPercent}%)</p>
              <p className="text-lg font-bold text-slate-900">{formatCurrency(estimate.taxAmount)}</p>
            </CardContent>
          </Card>
        )}
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="py-4 text-center">
            <p className="text-xs text-amber-700">Total</p>
            <p className="text-lg font-bold text-amber-800">{formatCurrency(estimate.total)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Line Items */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-slate-900">
            Line Items ({lineItems.length})
          </h2>
        </CardHeader>
        <CardContent>
          {lineItems.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No line items defined</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-4 min-w-[200px]">Description</th>
                    <th className="pb-3 pr-4 text-right w-20">Qty</th>
                    <th className="pb-3 pr-4 text-right w-28">Unit Price</th>
                    <th className="pb-3 pr-4 w-24">Cost Type</th>
                    <th className="pb-3 text-right w-28">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((item, i) => (
                    <tr key={item.id ?? i} className="border-b border-slate-100 last:border-0">
                      <td className="py-3 pr-4 text-slate-900">{item.description || "\u2014"}</td>
                      <td className="py-3 pr-4 text-right text-slate-600">{item.quantity}</td>
                      <td className="py-3 pr-4 text-right text-slate-600">{formatCurrency(item.unitPrice)}</td>
                      <td className="py-3 pr-4">
                        {item.costType ? (
                          <Badge variant={COST_TYPE_VARIANTS[item.costType] ?? "default"}>
                            {item.costType}
                          </Badge>
                        ) : (
                          <span className="text-slate-300">\u2014</span>
                        )}
                      </td>
                      <td className="py-3 text-right font-medium text-slate-900">
                        {formatCurrency(item.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 font-semibold">
                    <td className="py-3 pr-4 text-slate-900" colSpan={4}>Subtotal</td>
                    <td className="py-3 text-right text-slate-900">
                      {formatCurrency(lineItems.reduce((s, i) => s + i.amount, 0))}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Cost Breakdown by Type */}
      {Object.keys(costBreakdown).length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Cost Breakdown</h2>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {costTypeOrder
                .filter((type) => costBreakdown[type])
                .map((type) => {
                  const amount = costBreakdown[type];
                  const pct = estimate.subtotal > 0 ? (amount / estimate.subtotal) * 100 : 0;
                  return (
                    <div key={type}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="flex items-center gap-2">
                          <Badge variant={COST_TYPE_VARIANTS[type] ?? "default"}>{type}</Badge>
                          <span className="capitalize text-slate-700">{type}</span>
                        </span>
                        <span className="font-medium text-slate-900">
                          {formatCurrency(amount)}
                          <span className="ml-1 text-xs text-slate-400">({pct.toFixed(1)}%)</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200">
                        <div
                          className="h-2 rounded-full bg-amber-400"
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Details */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-slate-900">Details</h2>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-slate-500">Estimate Number</p>
              <p className="text-sm font-medium text-slate-900">{estimate.estimateNumber}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Issue Date</p>
              <p className="text-sm font-medium text-slate-900">{estimate.issueDate}</p>
            </div>
            {estimate.client && (
              <div>
                <p className="text-xs text-slate-500">Client</p>
                <p className="text-sm font-medium text-slate-900">{estimate.client}</p>
              </div>
            )}
            {estimate.validUntil && (
              <div>
                <p className="text-xs text-slate-500">Valid Until</p>
                <p className="text-sm font-medium text-slate-900">{estimate.validUntil}</p>
              </div>
            )}
            {estimate.location && (
              <div>
                <p className="text-xs text-slate-500">Location</p>
                <p className="text-sm font-medium text-slate-900">{estimate.location}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Notes */}
      {estimate.notes && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Notes</h2>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm text-slate-700">{estimate.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
