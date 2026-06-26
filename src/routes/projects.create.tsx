import { useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";
import { api } from "~/lib/api";
import type { ProjectData, ProjectStatus } from "~/lib/project-types";

export const Route = createFileRoute("/projects/create")({
  component: CreateProjectPage,
});

const STATUS_OPTIONS = [
  { value: "planning", label: "Planning" },
  { value: "active", label: "Active" },
  { value: "on-hold", label: "On Hold" },
];

function CreateProjectPage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [client, setClient] = useState("");
  const [location, setLocation] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("planning");
  const [contractAmount, setContractAmount] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [description, setDescription] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    if (!name.trim()) {
      setError("Project name is required");
      setSubmitting(false);
      return;
    }

    const payload: Partial<ProjectData> = {
      name: name.trim(),
      client: client.trim() || undefined,
      location: location.trim() || undefined,
      status,
      contractAmount: parseFloat(contractAmount) || 0,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      description: description.trim() || undefined,
    };

    const res = await api.post<ProjectData>("/api/projects", payload);
    if (res.ok && res.data?.id) {
      navigate({ to: `/projects/${res.data.id}` });
    } else {
      setError(res.error ?? "Failed to create project");
    }
    setSubmitting(false);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/projects">
        <Button variant="ghost" size="sm">&larr; Back to Projects</Button>
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">New Project</h1>
        <p className="mt-1 text-sm text-slate-500">
          Create a new construction project to track budgets, timelines, and costs
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">
              Basic Information
            </h2>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Project Name"
                required
                placeholder="e.g. Harbor View Condos"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Select
                label="Status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                options={STATUS_OPTIONS}
              />
              <Input
                label="Client"
                placeholder="e.g. Metro Properties"
                value={client}
                onChange={(e) => setClient(e.target.value)}
              />
              <Input
                label="Location"
                placeholder="e.g. Portland, OR"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Financials & Dates */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">
              Financials & Schedule
            </h2>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Input
                label="Contract Amount"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={contractAmount}
                onChange={(e) => setContractAmount(e.target.value)}
              />
              <Input
                label="Start Date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <Input
                label="End Date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Description */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Description</h2>
          </CardHeader>
          <CardContent>
            <textarea
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              rows={4}
              placeholder="Project scope, notes, or additional details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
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
          <Link to="/projects">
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
              "Create Project"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}