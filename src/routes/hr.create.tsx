import { useState } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";
import { api } from "~/lib/api";
import type { EmployeeData, EmployeeStatus, PayType } from "~/lib/hr-types";

export const Route = createFileRoute("/hr/create")({
  component: CreateEmployeePage,
});

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "on-leave", label: "On Leave" },
  { value: "inactive", label: "Inactive" },
  { value: "terminated", label: "Terminated" },
];

const ROLE_OPTIONS = [
  { value: "admin", label: "Admin" },
  { value: "manager", label: "Manager" },
  { value: "foreman", label: "Foreman" },
  { value: "carpenter", label: "Carpenter" },
  { value: "electrician", label: "Electrician" },
  { value: "plumber", label: "Plumber" },
  { value: "laborer", label: "Laborer" },
  { value: "engineer", label: "Engineer" },
  { value: "safety", label: "Safety Officer" },
  { value: "other", label: "Other" },
];

const PAY_PERIOD_OPTIONS = [
  { value: "weekly", label: "Weekly" },
  { value: "bi-weekly", label: "Bi-Weekly" },
  { value: "semi-monthly", label: "Semi-Monthly" },
  { value: "monthly", label: "Monthly" },
];

function CreateEmployeePage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Personal
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  // Employment
  const [role, setRole] = useState("laborer");
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState<EmployeeStatus>("active");
  const [hireDate, setHireDate] = useState(new Date().toISOString().slice(0, 10));

  // Pay
  const [payType, setPayType] = useState<PayType>("hourly");
  const [payRate, setPayRate] = useState("");
  const [payPeriod, setPayPeriod] = useState("weekly");

  // Emergency
  const [emergencyContact, setEmergencyContact] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");

  // Notes
  const [notes, setNotes] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    if (!firstName.trim() || !lastName.trim()) {
      setError("First and last name are required");
      setSubmitting(false);
      return;
    }

    const rate = parseFloat(payRate);
    if (isNaN(rate) || rate <= 0) {
      setError("Pay rate must be a positive number");
      setSubmitting(false);
      return;
    }

    const payload: Partial<EmployeeData> = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      role,
      department: department.trim() || undefined,
      status,
      payType,
      payRate: rate,
      payPeriod,
      hireDate: hireDate || undefined,
      emergencyContact: emergencyContact.trim() || undefined,
      emergencyPhone: emergencyPhone.trim() || undefined,
      notes: notes.trim() || undefined,
    };

    const res = await api.post<EmployeeData>("/api/employees", payload);
    if (res.ok && res.data?.id) {
      navigate({ to: `/hr/${res.data.id}` });
    } else {
      setError(res.error ?? "Failed to create employee");
    }
    setSubmitting(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link to="/hr">
        <Button variant="ghost" size="sm">&larr; Back to Employees</Button>
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-slate-900">Add Employee</h1>
        <p className="mt-1 text-sm text-slate-500">
          Add a new employee record to the directory
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Personal Information */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Personal Information</h2>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="First Name"
                required
                placeholder="e.g. Alex"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
              <Input
                label="Last Name"
                required
                placeholder="e.g. Morgan"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
              <Input
                label="Email"
                type="email"
                placeholder="alex@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                label="Phone"
                type="tel"
                placeholder="(555) 123-4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Employment Details */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Employment Details</h2>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                options={ROLE_OPTIONS}
              />
              <Input
                label="Department"
                placeholder="e.g. Framing, Electrical"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
              <Select
                label="Status"
                value={status}
                onChange={(e) => setStatus(e.target.value as EmployeeStatus)}
                options={STATUS_OPTIONS}
              />
              <Input
                label="Hire Date"
                type="date"
                value={hireDate}
                onChange={(e) => setHireDate(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Pay Information */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Pay Information</h2>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-700">Pay Type</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPayType("hourly")}
                    className={`flex-1 rounded-lg border-2 px-3 py-2 text-sm transition-colors ${
                      payType === "hourly"
                        ? "border-amber-500 bg-amber-50 font-medium text-amber-800"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    Hourly
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayType("salary")}
                    className={`flex-1 rounded-lg border-2 px-3 py-2 text-sm transition-colors ${
                      payType === "salary"
                        ? "border-amber-500 bg-amber-50 font-medium text-amber-800"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    Salary
                  </button>
                </div>
              </div>
              <Input
                label={payType === "hourly" ? "Hourly Rate ($)" : "Annual Salary ($)"}
                type="number"
                step="0.01"
                min="0"
                required
                placeholder={payType === "hourly" ? "e.g. 38.00" : "e.g. 85000"}
                value={payRate}
                onChange={(e) => setPayRate(e.target.value)}
              />
              <Select
                label="Pay Period"
                value={payPeriod}
                onChange={(e) => setPayPeriod(e.target.value)}
                options={PAY_PERIOD_OPTIONS}
              />
            </div>
          </CardContent>
        </Card>

        {/* Emergency Contact */}
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Emergency Contact</h2>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Contact Name"
                placeholder="e.g. Jane Morgan"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
              />
              <Input
                label="Contact Phone"
                type="tel"
                placeholder="(555) 987-6543"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
              />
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
              placeholder="Certifications, skills, or other notes..."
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
          <Link to="/hr">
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
              "Add Employee"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}