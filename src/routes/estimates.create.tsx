import { useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardFooter } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";
import { api } from "~/lib/api";
import type { EstimateData, EstimateLineItem } from "~/lib/estimate-types";

export const Route = createFileRoute("/estimates/create")({
  component: CreateEstimatePage,
});

interface LineItemForm {
  description: string;
  quantity: string;
  unitPrice: string;
  costType: string;
}

function emptyLineItem(): LineItemForm {
  return {
    description: "",
    quantity: "1",
    unitPrice: "0",
    costType: "",
  };
}

const COST_TYPE_OPTIONS = [
  { value: "", label: "Select type" },
  { value: "labor", label: "Labor" },
  { value: "material", label: "Material" },
  { value: "equipment", label: "Equipment" },
  { value: "subcontract", label: "Subcontract" },
  { value: "other", label: "Other" },
];

function formatCurrency(val: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);
}

function CreateEstimatePage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Common fields
  const [estimateNumber, setEstimateNumber] = useState("");
  const [projectName, setProjectName] = useState("");
  const [client, setClient] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [location, setLocation] = useState("");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [validUntil, setValidUntil] = useState("");
  const [notes, setNotes] = useState("");

  // Markup & Tax
  const [markupPercent, setMarkupPercent] = useState("15");
  const [taxPercent, setTaxPercent] = useState("0");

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
    costType: item.costType || undefined,
  }));

  const subtotal = parsedItems.reduce((sum, item) => sum + item.amount, 0);
  const markupPct = parseFloat(markupPercent) || 0;
  const taxPct = parseFloat(taxPercent) || 0;
  const markupAmount = subtotal * (markupPct / 100);
  const afterMarkup = subtotal + markupAmount;
  const taxAmount = afterMarkup * (taxPct / 100);
  const total = afterMarkup + taxAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    if (!estimateNumber.trim()) {
      setError("Estimate number is required");
      setSubmitting(false);
      return;
    }

    if (!projectName.trim()) {
      setError("Project name is required");
      setSubmitting(false);
      return;
    }

    if (parsedItems.length === 0 || parsedItems.every((i) => !i.description)) {
      setError("At least one line item with a description is required");
      setSubmitting(false);
      return;
    }

    const payload: Partial<EstimateData> = {
      estimateNumber: estimateNumber.trim(),
      projectName: projectName.trim(),
      client: client.trim() || undefined,
      clientEmail: clientEmail.trim() || undefined,
      clientPhone: clientPhone.trim() || undefined,
      location: location.trim() || undefined,
      status: "draft",
      issueDate,
      validUntil: validUntil || undefined,
      subtotal,
      markupPercent: markupPct > 0 ? markupPct : undefined,
      markupAmount: markupAmount > 0 ? markupAmount : undefined,
      taxPercent: taxPct > 0 ? taxPct : undefined,
      taxAmount: taxAmount > 0 ? taxAmount : undefined,
      total,
      notes: notes.trim() || undefined,
      lineItems: parsedItems.map((item) => ({
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        amount: item.amount,
        costType: item.costType as EstimateLineItem["costType"] | undefined,
      })),
    };

    const res = await api.post<EstimateData>("/api/estimates", payload);
    if (res.ok && res.data?.id) {
      navigate({ to: `/estimates/${res.data.id}` });
    } else {
      setError(res.error ?? "Failed to create estimate");
    }
    setSubmitting(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/estimates">
        <Button variant="ghost" size="sm">&larr; Back to Estimates</Button>
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">New Estimate</h1>
        <p className="mt-1 text-sm text-slate-500">
          Create a new bid or estimate with line items, markup, and tax
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Basic Information</h2>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Estimate Number"
                required
                placeholder="e.g. EST-0053"
                value={estimateNumber}
                onChange={(e) => setEstimateNumber(e.target.value)}
              />
              <Input
                label="Project Name"
                required
                placeholder="e.g. Downtown Office Tower"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
              />
              <Input
                label="Client Name"
                placeholder="e.g. Metro Properties"
                value={client}
                onChange={(e) => setClient(e.target.value)}
              />
              <Input
                label="Client Email"
                type="email"
                placeholder="client@example.com"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
              />
              <Input
                label="Client Phone"
                placeholder="(555) 123-4567"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
              />
              <Input
                label="Location"
                placeholder="City, State"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
              <Input
                label="Issue Date"
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
              />
              <Input
                label="Valid Until"
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Pricing */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Pricing</h2>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Markup %"
                type="number"
                step="0.1"
                min="0"
                placeholder="15"
                value={markupPercent}
                onChange={(e) => setMarkupPercent(e.target.value)}
              />
              <Input
                label="Tax %"
                type="number"
                step="0.1"
                min="0"
                placeholder="0"
                value={taxPercent}
                onChange={(e) => setTaxPercent(e.target.value)}
              />
            </div>

            {/* Running totals */}
            <div className="mt-4 border-t border-slate-200 pt-4">
              <div className="ml-auto w-full max-w-sm space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-medium text-slate-900">{formatCurrency(subtotal)}</span>
                </div>
                {markupPct > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Markup ({markupPct}%)</span>
                    <span className="font-medium text-slate-900">{formatCurrency(markupAmount)}</span>
                  </div>
                )}
                {taxPct > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Tax ({taxPct}%)</span>
                    <span className="font-medium text-slate-900">{formatCurrency(taxAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base">
                  <span className="font-semibold text-slate-900">Total</span>
                  <span className="font-bold text-amber-600">{formatCurrency(total)}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Line Items */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Line Items</h2>
              <Button type="button" variant="outline" size="sm" onClick={addLineItem}>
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
                    <th className="pb-3 pr-4 w-28">Cost Type</th>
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
                          placeholder="Description of item"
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
                      <td className="py-2 pr-4">
                        <select
                          className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white"
                          value={item.costType}
                          onChange={(e) =>
                            updateLineItem(i, "costType", e.target.value)
                          }
                        >
                          {COST_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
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
              placeholder="Scope of work, assumptions, exclusions, or payment terms..."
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
          <Link to="/estimates">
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
              "Create Estimate"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}