import { useState, useEffect } from "react";
import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { api } from "~/lib/api";
import type { EmployeeData, HRDocument, DocStatus } from "~/lib/hr-types";
import { EMPLOYEE_STATUS_VARIANTS, computeDocStatus, DOC_STATUS_VARIANTS, getDaysUntilExpiry, formatPayRate } from "~/lib/hr-types";

export const Route = createFileRoute("/hr/$id")({
  component: EmployeeDetailPage,
});

function formatCurrency(val: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);
}

function EmployeeDetailPage() {
  const { id } = useParams({ from: "/hr/$id" });
  const [employee, setEmployee] = useState<EmployeeData | null>(null);
  const [documents, setDocuments] = useState<HRDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [docsLoading, setDocsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Upload document state
  const [showUpload, setShowUpload] = useState(false);
  const [docType, setDocType] = useState("");
  const [docName, setDocName] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    const fetchEmployee = async () => {
      setLoading(true);
      setError(null);
      const res = await api.get<EmployeeData>(`/api/employees/${id}`);
      if (res.ok && res.data) {
        setEmployee(res.data);
      } else {
        setError(res.error ?? "Failed to load employee");
      }
      setLoading(false);
    };
    fetchEmployee();
  }, [id]);

  useEffect(() => {
    const fetchDocs = async () => {
      setDocsLoading(true);
      const res = await api.get<HRDocument[]>(`/api/employees/${id}/documents`);
      if (res.ok && res.data) {
        setDocuments(res.data);
      }
      setDocsLoading(false);
    };
    fetchDocs();
  }, [id]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docType.trim() || !docName.trim()) {
      setUploadError("Document type and name are required");
      return;
    }
    setUploading(true);
    setUploadError(null);

    const payload = {
      employeeId: id,
      documentType: docType.trim(),
      fileName: docName.trim(),
      expiryDate: expiryDate || undefined,
      status: expiryDate ? computeDocStatus(expiryDate) : ("valid" as DocStatus),
    };

    const res = await api.post<HRDocument>("/api/hr/documents", payload);
    if (res.ok && res.data) {
      setDocuments((prev) => [res.data!, ...prev]);
      setShowUpload(false);
      setDocType("");
      setDocName("");
      setExpiryDate("");
    } else {
      setUploadError(res.error ?? "Failed to upload document");
    }
    setUploading(false);
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-300 border-t-amber-600" />
        <span className="ml-3 text-sm text-slate-500">Loading employee...</span>
      </div>
    );
  }

  // Error state
  if (error || !employee) {
    return (
      <div className="space-y-6">
        <Link to="/hr">
          <Button variant="ghost">&larr; Back to Employees</Button>
        </Link>
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-red-700">{error ?? "Employee not found"}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link to="/hr">
        <Button variant="ghost" size="sm">&larr; Back to Employees</Button>
      </Link>

      {/* Employee Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          {/* Avatar placeholder */}
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-100">
            <span className="text-xl font-bold text-amber-700">
              {employee.firstName[0]}{employee.lastName[0]}
            </span>
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">
                {employee.firstName} {employee.lastName}
              </h1>
              <Badge variant={EMPLOYEE_STATUS_VARIANTS[employee.status]}>
                {employee.status}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {employee.role}{employee.department ? ` \u00b7 ${employee.department}` : ""}
            </p>
          </div>
        </div>
      </div>

      {/* Profile & Pay Info */}
      <div className="grid gap-6 sm:grid-cols-2">
        {/* Profile */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Profile</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-500">First Name</p>
                <p className="text-sm font-medium text-slate-900">{employee.firstName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Last Name</p>
                <p className="text-sm font-medium text-slate-900">{employee.lastName}</p>
              </div>
              {employee.email && (
                <div>
                  <p className="text-xs text-slate-500">Email</p>
                  <p className="text-sm font-medium text-slate-900">{employee.email}</p>
                </div>
              )}
              {employee.phone && (
                <div>
                  <p className="text-xs text-slate-500">Phone</p>
                  <p className="text-sm font-medium text-slate-900">{employee.phone}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-slate-500">Role</p>
                <p className="text-sm font-medium text-slate-900">{employee.role}</p>
              </div>
              {employee.department && (
                <div>
                  <p className="text-xs text-slate-500">Department</p>
                  <p className="text-sm font-medium text-slate-900">{employee.department}</p>
                </div>
              )}
              {employee.emergencyContact && (
                <div>
                  <p className="text-xs text-slate-500">Emergency Contact</p>
                  <p className="text-sm font-medium text-slate-900">{employee.emergencyContact}</p>
                </div>
              )}
              {employee.emergencyPhone && (
                <div>
                  <p className="text-xs text-slate-500">Emergency Phone</p>
                  <p className="text-sm font-medium text-slate-900">{employee.emergencyPhone}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Pay & Employment */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Pay &amp; Employment</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-500">Pay Type</p>
                <p className="text-sm font-medium capitalize text-slate-900">{employee.payType}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Pay Rate</p>
                <p className="text-sm font-medium text-slate-900">
                  {formatPayRate(employee.payType, employee.payRate)}
                </p>
              </div>
              {employee.payPeriod && (
                <div>
                  <p className="text-xs text-slate-500">Pay Period</p>
                  <p className="text-sm font-medium capitalize text-slate-900">{employee.payPeriod}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <Badge variant={EMPLOYEE_STATUS_VARIANTS[employee.status]}>
                  {employee.status}
                </Badge>
              </div>
              {employee.hireDate && (
                <div>
                  <p className="text-xs text-slate-500">Hire Date</p>
                  <p className="text-sm font-medium text-slate-900">{employee.hireDate}</p>
                </div>
              )}
              {employee.terminationDate && (
                <div>
                  <p className="text-xs text-slate-500">Termination Date</p>
                  <p className="text-sm font-medium text-slate-900">{employee.terminationDate}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Notes */}
      {employee.notes && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Notes</h2>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm text-slate-700">{employee.notes}</p>
          </CardContent>
        </Card>
      )}

      {/* Documents */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              Documents ({documents.length})
            </h2>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowUpload(!showUpload)}
            >
              {showUpload ? "Cancel" : "+ Upload Document"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Upload Form */}
          {showUpload && (
            <form onSubmit={handleUpload} className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  label="Document Type"
                  required
                  placeholder="e.g. OSHA 30, W-4"
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                />
                <Input
                  label="File Name"
                  required
                  placeholder="e.g. osha30-cert.pdf"
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                />
                <Input
                  label="Expiry Date"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                />
              </div>

              {uploadError && (
                <p className="text-xs text-red-600">{uploadError}</p>
              )}

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => { setShowUpload(false); setUploadError(null); }}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={uploading}>
                  {uploading ? "Uploading..." : "Upload"}
                </Button>
              </div>
            </form>
          )}

          {/* Document List */}
          {docsLoading ? (
            <div className="flex items-center justify-center py-6">
              <div className="h-5 w-5 animate-spin rounded-full border-3 border-slate-300 border-t-amber-600" />
              <span className="ml-2 text-sm text-slate-500">Loading documents...</span>
            </div>
          ) : documents.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No documents on file</p>
          ) : (
            <div className="space-y-3">
              {documents.map((doc) => {
                const status = computeDocStatus(doc.expiryDate);
                const daysLeft = getDaysUntilExpiry(doc.expiryDate);

                return (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between border-b border-slate-100 pb-3 last:border-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3">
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
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900">{doc.documentType}</p>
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
                      {status === "expiring-soon" ? `${daysLeft}d` : status}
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
