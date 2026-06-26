import { useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardFooter } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";
import { Badge } from "~/components/ui/badge";
import { api } from "~/lib/api";
import type {
  InvoiceData,
  InvoiceType,
  InvoiceLineItem,
} from "~/lib/invoice-types";

export const Route = createFileRoute("/invoicing/create")({
  component: CreateInvoicePage,
});

interface LineItemForm {
  description: string;
  quantity: string;
  unitPrice: string;
  previousCompleted: string;
  thisPeriod: string;
  remaining: string;
}

function emptyLineItem(): LineItemForm {
  return {
    description: "",
    quantity: "1",
    unitPrice: "0",
    previousCompleted: "0",
    thisPeriod: "0",
    remaining: "0",
  };
}

function CreateInvoicePage() {
  const navigate = useNavigate();
  const [type, setType] = useState<InvoiceType>("standard");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Common fields
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [projectId, setProjectId] = useState("");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");

  // AIA-specific fields
  const [applicationNumber, setApplicationNumber] = useState("");
  const [contractSum, setContractSum] = useState("");
  const [retentionPercent, setRetentionPercent] = useState("10");

  // Line items
  const [lineItems, setLineItems] = useState<LineItemForm[]>([emptyLineItem()]);

  const addLineItem = () => {
    setLineItems((prev) => [...prev, emptyLineItem()]);
  };

  const removeLineItem = (index: number) => {
    setLineItems((prev) => prev.filter((_, i) => i !== index));
  };

  const updateLineItem = (
    index: number,
    field: keyof LineItemForm,
    value: string,
  ) => {
    setLineItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  };

  // Computed values
  const parsedItems = lineItems.map((item) => ({
    description: item.description,
    quantity: parseFloat(item.quantity) || 0,
    unitPrice: parseFloat(item.unitPrice) || 0,
    amount: (parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0),
    previousCompleted: parseFloat(item.previousCompleted) || 0,
    thisPeriod: parseFloat(item.thisPeriod) || 0,
    remaining: parseFloat(item.remaining) || 0,
  }));

  const subtotal = parsedItems.reduce((sum, item) => sum + item.amount, 0);
  const thisPeriodTotal = type === "aia"
    ? parsedItems.reduce((sum, item) => sum + item.thisPeriod, 0)
    : subtotal;
  const previousCompletedTotal = type === "aia"
    ? parsedItems.reduce((sum, item) => sum + item.previousCompleted, 0)
    : 0;
  const totalCompletedNet = previousCompletedTotal + thisPeriodTotal;
  const retentionAmount =
    type === "aia" && retentionPercent
      ? totalCompletedNet * (parseFloat(retentionPercent) / 100)
      : 0;
  const netDue = type === "aia" ? thisPeriodTotal - retentionAmount : subtotal;
  const total = type === "aia" ? netDue : subtotal;

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    if (!invoiceNumber.trim()) {
      setError("Invoice number is required");
      setSubmitting(false);
      return;
    }

    const payload: Partial<InvoiceData> & { projectId: string } = {
      invoiceNumber: invoiceNumber.trim(),
      projectId: projectId || "default",
      type,
      issueDate,
      dueDate,
      notes: notes || undefined,
      subtotal,
      total,
      ...(type === "aia"
        ? {
            applicationNumber: applicationNumber ? parseInt(applicationNumber) : undefined,
            contractSum: contractSum ? parseFloat(contractSum) : undefined,
            previousCompletedTotal,
            thisPeriodTotal,
            totalCompletedNet,
            retentionPercent: retentionPercent ? parseFloat(retentionPercent) : undefined,
            retentionAmount,
            netDue,
            scheduleOfValues: parsedItems.map((item) => ({
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              amount: item.amount,
              previousCompleted: item.previousCompleted,
              thisPeriod: item.thisPeriod,
              remaining: item.remaining,
            })),
          }
        : {
            lineItems: parsedItems.map((item) => ({
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              amount: item.amount,
            })),
          }),
    };

    const res = await api.post<InvoiceData>("/api/invoices", payload);
    if (res.ok && res.data?.id) {
      navigate({ to: `/invoicing/${res.data.id}` });
    } else {
      setError(res.error ?? "Failed to create invoice");
    }
    setSubmitting(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/invoicing">
        <Button variant="ghost" size="sm">&larr; Back to Invoices</Button>
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">New Invoice</h1>
        <p className="mt-1 text-sm text-slate-500">
          Create a new invoice — choose between AIA G702/G703 or Standard AR format
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Invoice Type Selector */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">
              Invoice Type
            </h2>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => setType("standard")}
                className={`flex-1 rounded-lg border-2 p-4 text-left transition-colors ${
                  type === "standard"
                    ? "border-amber-500 bg-amber-50"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">
                  Standard AR Invoice
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Simple line-item invoice with quantity, unit price, and total
                </p>
              </button>
              <button
                type="button"
                onClick={() => setType("aia")}
                className={`flex-1 rounded-lg border-2 p-4 text-left transition-colors ${
                  type === "aia"
                    ? "border-amber-500 bg-amber-50"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">
                  AIA G702/G703
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Application for payment with schedule of values, retention, and
                  progress billing
                </p>
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Common Fields */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">
              Invoice Details
            </h2>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Invoice Number"
                required
                placeholder="e.g. INV-0250"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
              />
              <Input
                label="Project"
                placeholder="Project ID or name"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
              />
              <Input
                label="Issue Date"
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
              />
              <Input
                label="Due Date"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            {/* AIA-specific fields */}
            {type === "aia" && (
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <Input
                  label="Application #"
                  type="number"
                  placeholder="e.g. 1"
                  value={applicationNumber}
                  onChange={(e) => setApplicationNumber(e.target.value)}
                />
                <Input
                  label="Contract Sum"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={contractSum}
                  onChange={(e) => setContractSum(e.target.value)}
                />
                <Input
                  label="Retention %"
                  type="number"
                  step="0.1"
                  placeholder="10"
                  value={retentionPercent}
                  onChange={(e) => setRetentionPercent(e.target.value)}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Line Items / Schedule of Values */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                {type === "aia" ? "Schedule of Values" : "Line Items"}
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addLineItem}
              >
                + Add Item
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-2">#</th>
                    <th className="pb-3 pr-4 min-w-[200px]">Description</th>
                    <th className="pb-3 pr-4 text-right w-20">Qty</th>
                    <th className="pb-3 pr-4 text-right w-28">Unit Price</th>
                    {type === "aia" && (
                      <>
                        <th className="pb-3 pr-4 text-right w-28">
                          Previous Completed
                        </th>
                        <th className="pb-3 pr-4 text-right w-28">
                          This Period
                        </th>
                        <th className="pb-3 pr-4 text-right w-28">Remaining</th>
                      </>
                    )}
                    <th className="pb-3 text-right w-28">Amount</th>
                    <th className="pb-3 w-10" />
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((item, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="py-2 pr-2 text-xs text-slate-400 align-top pt-3">
                        {i + 1}
                      </td>
                      <td className="py-2 pr-4">
                        <input
                          className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          placeholder="Description of work"
                          value={item.description}
                          onChange={(e) =>
                            updateLineItem(i, "description", e.target.value)
                          }
                        />
                      </td>
                      <td className="py-2 pr-4">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          className="w-full rounded border border-slate-300 px-2 py-1.5 text-right text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          value={item.quantity}
                          onChange={(e) =>
                            updateLineItem(i, "quantity", e.target.value)
                          }
                        />
                      </td>
                      <td className="py-2 pr-4">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="w-full rounded border border-slate-300 px-2 py-1.5 text-right text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateLineItem(i, "unitPrice", e.target.value)
                          }
                        />
                      </td>
                      {type === "aia" && (
                        <>
                          <td className="py-2 pr-4">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              className="w-full rounded border border-slate-300 px-2 py-1.5 text-right text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                              value={item.previousCompleted}
                              onChange={(e) =>
                                updateLineItem(
                                  i,
                                  "previousCompleted",
                                  e.target.value,
                                )
                              }
                            />
                          </td>
                          <td className="py-2 pr-4">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              className="w-full rounded border border-slate-300 px-2 py-1.5 text-right text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                              value={item.thisPeriod}
                              onChange={(e) =>
                                updateLineItem(i, "thisPeriod", e.target.value)
                              }
                            />
                          </td>
                          <td className="py-2 pr-4">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              className="w-full rounded border border-slate-300 px-2 py-1.5 text-right text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                              value={item.remaining}
                              onChange={(e) =>
                                updateLineItem(i, "remaining", e.target.value)
                              }
                            />
                          </td>
                        </>
                      )}
                      <td className="py-2 pr-4 text-right text-sm font-medium text-slate-900 align-top pt-3">
                        {formatCurrency(
                          (parseFloat(item.quantity) || 0) *
                            (parseFloat(item.unitPrice) || 0),
                        )}
                      </td>
                      <td className="py-2 align-top pt-2">
                        {lineItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeLineItem(i)}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-4 w-4"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                            >
                              <path
                                fillRule="evenodd"
                                d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="mt-4 border-t border-slate-200 pt-4">
              <div className="ml-auto w-full max-w-sm space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-medium text-slate-900">
                    {formatCurrency(subtotal)}
                  </span>
                </div>
                {type === "aia" && (
                  <>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">
                        Less Retention ({retentionPercent || 0}%)
                      </span>
                      <span className="font-medium text-red-600">
                        -{formatCurrency(retentionAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Net Due</span>
                      <span className="font-medium text-slate-900">
                        {formatCurrency(netDue)}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base">
                  <span className="font-semibold text-slate-900">Total</span>
                  <span className="font-bold text-amber-600">
                    {formatCurrency(total)}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Notes */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Notes</h2>
          </CardHeader>
          <CardContent>
            <textarea
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              rows={3}
              placeholder="Optional notes or payment terms..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </CardContent>
        </Card>

        {/* Error */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Submit */}
        <div className="flex items-center justify-end gap-4">
          <Link to="/invoicing">
            <Button type="button" variant="ghost">
              Cancel
            </Button>
          </Link>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Creating...
              </span>
            ) : (
              "Create Invoice"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}