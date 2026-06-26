import { useState, useEffect } from "react";
import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardFooter } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";
import { api } from "~/lib/api";
import type {
  ProjectData,
  ProjectStatus,
  CostCode,
  CostType,
} from "~/lib/project-types";
import type { InvoiceData } from "~/lib/invoice-types";

export const Route = createFileRoute("/projects/$id")({
  component: ProjectDetailPage,
});

const STATUS_VARIANTS: Record<ProjectStatus, "success" | "warning" | "danger" | "info" | "default"> = {
  planning: "default",
  active: "success",
  "on-hold": "warning",
  completed: "info",
  cancelled: "default",
};

const COST_TYPE_VARIANTS: Record<CostType, "info" | "warning" | "default" | "danger"> = {
  labor: "info",
  material: "warning",
  equipment: "default",
  subcontract: "danger",
};

function ProjectDetailPage() {
  const { id } = useParams({ from: "/projects/$id" });
  const [project, setProject] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<InvoiceData[]>([]);
  const [invoicesLoading, setInvoicesLoading] = useState(false);
  const [updating, setUpdating] = useState(false);

  const [showCostCodeForm, setShowCostCodeForm] = useState(false);
  const [ccCode, setCcCode] = useState("");
  const [ccDesc, setCcDesc] = useState("");
  const [ccType, setCcType] = useState<CostType>("labor");
  const [ccBudget, setCcBudget] = useState("");
  const [ccSubmitting, setCcSubmitting] = useState(false);

  useEffect(() => {
    const fetchProject = async () => {
      setLoading(true);
      setError(null);
      const res = await api.get<ProjectData>(`/api/projects/${id}`);
      if (res.ok && res.data) {
        setProject(res.data);
      } else {
        setError(res.error ?? "Failed to load project");
      }
      setLoading(false);
    };
    fetchProject();

    const fetchInvoices = async () => {
      setInvoicesLoading(true);
      const res = await api.get<{ data: InvoiceData[]; total: number }>(
        "/api/invoices?projectId=" + id,
      );
      if (res.ok && res.data) {
        setInvoices(res.data.data);
      }
      setInvoicesLoading(false);
    };
    fetchInvoices();
  }, [id]);

  const updateStatus = async (status: ProjectStatus) => {
    if (!project?.id) return;
    setUpdating(true);
    const res = await api.patch<ProjectData>("/api/projects/" + project.id, { status });
    if (res.ok && res.data) {
      setProject(res.data);
    }
    setUpdating(false);
  };

  const addCostCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project?.id || !ccCode.trim()) return;
    setCcSubmitting(true);
    const res = await api.post<CostCode>("/api/projects/" + project.id + "/cost-codes", {
      code: ccCode.trim(),
      description: ccDesc.trim(),
      costType: ccType,
      budgetAmount: parseFloat(ccBudget) || 0,
    });
    if (res.ok && res.data) {
      const updated = await api.get<ProjectData>("/api/projects/" + project.id);
      if (updated.ok && updated.data) setProject(updated.data);
      setCcCode("");
      setCcDesc("");
      setCcType("labor");
      setCcBudget("");
      setShowCostCodeForm(false);
    }
    setCcSubmitting(false);
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-300 border-t-amber-600" />
        <span className="ml-3 text-sm text-slate-500">Loading project...</span>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="space-y-6">
        <Link to="/projects">
          <Button variant="ghost">&larr; Back to Projects</Button>
        </Link>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-red-700">{error ?? "Project not found"}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const budgetPct = project.budgetAmount && project.spentAmount !== undefined
    ? Math.round((project.spentAmount / project.budgetAmount) * 100)
    : 0;
  const costCodes = project.costCodes ?? [];

  return (
    <div className="space-y-6">
      <Link to="/projects">
        <Button variant="ghost" size="sm">&larr; Back to Projects</Button>
      </Link>

      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{project.name}</h1>
            <Badge variant={STATUS_VARIANTS[project.status]}>{project.status}</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {[project.client, project.location].filter(Boolean).join(" \u00b7 ") || "\u2014"}
          </p>
        </div>

        <div className="flex gap-2">
          {project.status === "planning" && (
            <Button onClick={() => updateStatus("active")} disabled={updating}>
              {updating ? "Starting..." : "Start Project"}
            </Button>
          )}
          {project.status === "active" && (
            <>
              <Button variant="outline" onClick={() => updateStatus("on-hold")} disabled={updating}>
                Put on Hold
              </Button>
              <Button onClick={() => updateStatus("completed")} disabled={updating}>
                Complete
              </Button>
            </>
          )}
          {project.status === "on-hold" && (
            <Button onClick={() => updateStatus("active")} disabled={updating}>
              Resume
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent>
            <p className="text-sm text-slate-500">Contract Amount</p>
            <p className="text-2xl font-bold text-slate-900">
              {formatCurrency(project.contractAmount)}
            </p>
          </CardContent>
        </Card>
        {project.budgetAmount !== undefined && (
          <Card>
            <CardContent>
              <p className="text-sm text-slate-500">Budget</p>
              <p className="text-2xl font-bold text-slate-900">
                {formatCurrency(project.budgetAmount)}
              </p>
            </CardContent>
          </Card>
        )}
        {project.spentAmount !== undefined && (
          <Card>
            <CardContent>
              <p className="text-sm text-slate-500">Spent</p>
              <p className="text-2xl font-bold text-amber-600">
                {formatCurrency(project.spentAmount)}
              </p>
            </CardContent>
          </Card>
        )}
        {project.endDate && (
          <Card>
            <CardContent>
              <p className="text-sm text-slate-500">End Date</p>
              <p className="text-2xl font-bold text-slate-900">{project.endDate}</p>
            </CardContent>
          </Card>
        )}
      </div>

      {project.budgetAmount && project.spentAmount !== undefined && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Budget Progress</h2>
          </CardHeader>
          <CardContent>
            <div className="mb-2 flex justify-between text-sm">
              <span className="text-slate-500">{budgetPct}% of budget used</span>
              <span className="text-slate-500">
                {formatCurrency(project.spentAmount)} / {formatCurrency(project.budgetAmount)}
              </span>
            </div>
            <div className="h-3 rounded-full bg-slate-200">
              <div
                className={"h-3 rounded-full " + (budgetPct > 90 ? "bg-red-500" : budgetPct > 75 ? "bg-amber-500" : "bg-emerald-500")}
                style={{ width: Math.min(budgetPct, 100) + "%" }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              Cost Codes ({costCodes.length})
            </h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowCostCodeForm(!showCostCodeForm)}
            >
              {showCostCodeForm ? "Cancel" : "+ Add Cost Code"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {showCostCodeForm && (
            <form onSubmit={addCostCode} className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <Input label="Code" required placeholder="e.g. 01-100" value={ccCode} onChange={(e) => setCcCode(e.target.value)} />
                <Input label="Description" placeholder="e.g. Site Preparation" value={ccDesc} onChange={(e) => setCcDesc(e.target.value)} />
                <Select label="Cost Type" value={ccType} onChange={(e) => setCcType(e.target.value as CostType)}
                  options={[
                    { value: "labor", label: "Labor" },
                    { value: "material", label: "Material" },
                    { value: "equipment", label: "Equipment" },
                    { value: "subcontract", label: "Subcontract" },
                  ]}
                />
                <Input label="Budget Amount" type="number" step="0.01" placeholder="0.00" value={ccBudget} onChange={(e) => setCcBudget(e.target.value)} />
                <div className="flex items-end">
                  <Button type="submit" disabled={ccSubmitting || !ccCode.trim()}>
                    {ccSubmitting ? "Adding..." : "Add"}
                  </Button>
                </div>
              </div>
            </form>
          )}

          {costCodes.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No cost codes defined yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-4">Code</th>
                    <th className="pb-3 pr-4">Description</th>
                    <th className="pb-3 pr-4">Type</th>
                    <th className="pb-3 pr-4 text-right">Budget</th>
                    <th className="pb-3 pr-4 text-right">Actual</th>
                    <th className="pb-3 text-right">Remaining</th>
                  </tr>
                </thead>
                <tbody>
                  {costCodes.map((cc, i) => {
                    const actual = cc.actualAmount ?? 0;
                    const remaining = cc.budgetAmount - actual;
                    return (
                      <tr key={cc.id ?? i} className="border-b border-slate-100 last:border-0">
                        <td className="py-3 pr-4 font-mono text-sm font-medium text-slate-900">{cc.code}</td>
                        <td className="py-3 pr-4 text-slate-600">{cc.description || "\u2014"}</td>
                        <td className="py-3 pr-4"><Badge variant={COST_TYPE_VARIANTS[cc.costType]}>{cc.costType}</Badge></td>
                        <td className="py-3 pr-4 text-right text-slate-900">{formatCurrency(cc.budgetAmount)}</td>
                        <td className="py-3 pr-4 text-right">
                          <span className={actual > cc.budgetAmount ? "font-medium text-red-600" : "text-slate-900"}>{formatCurrency(actual)}</span>
                        </td>
                        <td className="py-3 text-right">
                          <span className={remaining < 0 ? "font-medium text-red-600" : "text-emerald-600"}>{formatCurrency(remaining)}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 font-semibold">
                    <td className="py-3 pr-4 text-slate-900" colSpan={3}>Total</td>
                    <td className="py-3 pr-4 text-right text-slate-900">
                      {formatCurrency(costCodes.reduce((s, cc) => s + cc.budgetAmount, 0))}
                    </td>
                    <td className="py-3 pr-4 text-right">
                      {formatCurrency(costCodes.reduce((s, cc) => s + (cc.actualAmount ?? 0), 0))}
                    </td>
                    <td className="py-3 text-right">
                      {formatCurrency(costCodes.reduce((s, cc) => s + cc.budgetAmount - (cc.actualAmount ?? 0), 0))}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-slate-900">Invoices ({invoices.length})</h2>
        </CardHeader>
        <CardContent>
          {invoicesLoading ? (
            <div className="flex items-center justify-center py-6">
              <div className="h-5 w-5 animate-spin rounded-full border-3 border-slate-300 border-t-amber-600" />
              <span className="ml-2 text-sm text-slate-500">Loading invoices...</span>
            </div>
          ) : invoices.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No invoices linked to this project</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {invoices.map((inv) => (
                <Link key={inv.id} to={"/invoicing/" + inv.id}
                  className="flex items-center justify-between py-3 hover:bg-slate-50 -mx-6 px-6 transition-colors">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{inv.invoiceNumber}</p>
                    <p className="text-xs text-slate-500">{inv.type === "aia" ? "AIA" : "Standard"} \u00b7 Due {inv.dueDate}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-slate-900">{formatCurrency(inv.total)}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {project.description && (
        <Card>
          <CardHeader><h2 className="text-lg font-semibold text-slate-900">Description</h2></CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm text-slate-700">{project.description}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
