import { useState, useEffect, useCallback, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";
import { api } from "~/lib/api";
import { useAuth } from "~/lib/auth";
import type {
  TimeEntry,
  ActiveClockIn,
  WeeklySummary,
  TimeEntryStatus,
  TimeEntryFilters,
  PaginatedResponse,
  ClockInRequest,
} from "~/lib/time-types";

export const Route = createFileRoute("/time-tracking")({
  component: TimeTrackingPage,
});

// ─── Constants ────────────────────────────────────────────────────

const STATUS_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "active", label: "Active" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const STATUS_VARIANTS: Record<TimeEntryStatus, "success" | "warning" | "danger" | "info" | "default"> = {
  active: "info",
  pending: "warning",
  approved: "success",
  rejected: "danger",
};

const PROJECT_OPTIONS = [
  { value: "", label: "All Projects" },
  { value: "proj-1", label: "Harbor View Condos" },
  { value: "proj-2", label: "Oak Street Renovation" },
  { value: "proj-3", label: "Riverside Apartments" },
  { value: "proj-4", label: "Westside Commercial" },
];

const EMPLOYEE_OPTIONS = [
  { value: "", label: "All Employees" },
  { value: "emp-1", label: "Alex Morgan" },
  { value: "emp-2", label: "Carlos Vega" },
  { value: "emp-3", label: "Diana Ross" },
  { value: "emp-4", label: "Eli Grant" },
];

// ─── Helpers ──────────────────────────────────────────────────────

function formatCurrency(val: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);
}

function formatElapsed(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function formatHours(hours: number): string {
  const whole = Math.floor(hours);
  const frac = Math.round((hours - whole) * 60);
  return frac > 0 ? `${whole}h ${frac}m` : `${whole}h`;
}

function getToday(): string {
  return new Date().toISOString().split("T")[0];
}

function getWeekStart(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
  const monday = new Date(d.setDate(diff));
  return monday.toISOString().split("T")[0];
}

function getWeekEnd(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1) + 6; // Sunday
  const sunday = new Date(d.setDate(diff));
  return sunday.toISOString().split("T")[0];
}

// ─── Main Component ───────────────────────────────────────────────

function TimeTrackingPage() {
  const { user } = useAuth();
  const isManager = user?.role === "admin" || user?.role === "manager";

  // ── Clock in/out state ──────────────────────────────────────

  const [activeClock, setActiveClock] = useState<ActiveClockIn | null>(null);
  const [clockLoading, setClockLoading] = useState(false);
  const [clockError, setClockError] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "fetching" | "success" | "error">("idle");
  const [selectedProject, setSelectedProject] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const gpsCoords = useRef<{ lat: number; lng: number } | null>(null);

  // ── Summary state ───────────────────────────────────────────

  const [todayHours, setTodayHours] = useState(0);
  const [employeesClockedIn, setEmployeesClockedIn] = useState(0);
  const [weeklySummary, setWeeklySummary] = useState<WeeklySummary | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  // ── Entries state ───────────────────────────────────────────

  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(true);
  const [entriesError, setEntriesError] = useState<string | null>(null);
  const [filters, setFilters] = useState<TimeEntryFilters>({
    dateFrom: getWeekStart(),
    dateTo: getWeekEnd(),
    projectId: "",
    employeeId: "",
    status: "",
    page: 1,
    limit: 50,
  });
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  // ── Approve/reject loading ──────────────────────────────────

  const [approvingId, setApprovingId] = useState<string | null>(null);

  // ── GPS Capture ─────────────────────────────────────────────

  const captureGps = useCallback(async (): Promise<{ lat: number; lng: number } | null> => {
    if (!navigator.geolocation) {
      setGpsStatus("error");
      return null;
    }

    setGpsStatus("fetching");

    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        });
      });

      const coords = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      };
      gpsCoords.current = coords;
      setGpsStatus("success");
      return coords;
    } catch {
      setGpsStatus("error");
      return null;
    }
  }, []);

  // ── Fetch active clock on mount ─────────────────────────────

  const fetchActiveClock = useCallback(async () => {
    const res = await api.get<ActiveClockIn>("/api/time-entries/active");
    if (res.ok && res.data) {
      setActiveClock(res.data);
      const clockInTime = new Date(res.data.clockIn).getTime();
      const now = Date.now();
      setElapsed(Math.floor((now - clockInTime) / 1000));
    } else {
      setActiveClock(null);
      setElapsed(0);
    }
  }, []);

  // ── Timer for elapsed time ──────────────────────────────────

  useEffect(() => {
    if (activeClock) {
      timerRef.current = setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [activeClock]);

  // ── Fetch summary data ──────────────────────────────────────

  const fetchSummary = useCallback(async () => {
    // Today hours
    const todayRes = await api.get<{ hours: number; clockedIn: number }>(
      `/api/time-entries/summary?date=${getToday()}`,
    );
    if (todayRes.ok && todayRes.data) {
      setTodayHours(todayRes.data.hours);
      setEmployeesClockedIn(todayRes.data.clockedIn);
    }

    // Weekly summary
    const weekRes = await api.get<WeeklySummary>(
      `/api/time-entries/weekly-summary?from=${getWeekStart()}&to=${getWeekEnd()}`,
    );
    if (weekRes.ok && weekRes.data) {
      setWeeklySummary(weekRes.data);
    }

    // Pending count
    const pendingRes = await api.get<{ count: number }>("/api/time-entries?status=pending&limit=1");
    if (pendingRes.ok && pendingRes.data) {
      // The total from paginated response gives us the count
      const countRes = await api.get<PaginatedResponse<TimeEntry>>("/api/time-entries?status=pending&limit=1&page=1");
      if (countRes.ok && countRes.data) {
        setPendingCount(countRes.data.total);
      }
    }
  }, []);

  // ── Fetch entries ───────────────────────────────────────────

  const fetchEntries = useCallback(async () => {
    setEntriesLoading(true);
    setEntriesError(null);

    const params = new URLSearchParams();
    if (filters.dateFrom) params.set("from", filters.dateFrom);
    if (filters.dateTo) params.set("to", filters.dateTo);
    if (filters.projectId) params.set("projectId", filters.projectId);
    if (filters.employeeId) params.set("employeeId", filters.employeeId);
    if (filters.status) params.set("status", filters.status);
    if (filters.page) params.set("page", String(filters.page));
    if (filters.limit) params.set("limit", String(filters.limit));

    const res = await api.get<PaginatedResponse<TimeEntry>>(
      `/api/time-entries?${params.toString()}`,
    );

    if (res.ok && res.data) {
      setEntries(res.data.data);
      setPagination({ total: res.data.total, totalPages: res.data.totalPages });
    } else {
      setEntriesError(res.error ?? "Failed to load time entries");
      setEntries([]);
    }

    setEntriesLoading(false);
  }, [filters]);

  // ── Initial data load ───────────────────────────────────────

  useEffect(() => {
    fetchActiveClock();
    fetchSummary();
  }, [fetchActiveClock, fetchSummary]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  // ── Clock In ────────────────────────────────────────────────

  const handleClockIn = async () => {
    setClockLoading(true);
    setClockError(null);

    const coords = gpsCoords.current;
    const body: ClockInRequest = {
      projectId: selectedProject || undefined,
      latitude: coords?.lat,
      longitude: coords?.lng,
    };

    const res = await api.post<ActiveClockIn>("/api/time-entries/clock-in", body);

    if (res.ok && res.data) {
      setActiveClock(res.data);
      const clockInTime = new Date(res.data.clockIn).getTime();
      setElapsed(Math.floor((Date.now() - clockInTime) / 1000));
      gpsCoords.current = null;
      setGpsStatus("idle");
      // Refresh summary
      fetchSummary();
    } else {
      setClockError(res.error ?? "Failed to clock in");
    }

    setClockLoading(false);
  };

  // ── Clock Out ───────────────────────────────────────────────

  const handleClockOut = async () => {
    if (!activeClock) return;

    setClockLoading(true);
    setClockError(null);

    const coords = gpsCoords.current;
    const res = await api.post<{ timeEntry: TimeEntry }>(
      `/api/time-entries/${activeClock.id}/clock-out`,
      {
        latitude: coords?.lat,
        longitude: coords?.lng,
      },
    );

    if (res.ok) {
      setActiveClock(null);
      setElapsed(0);
      gpsCoords.current = null;
      setGpsStatus("idle");
      // Refresh entries and summary
      fetchEntries();
      fetchSummary();
    } else {
      setClockError(res.error ?? "Failed to clock out");
    }

    setClockLoading(false);
  };

  // ── Approve / Reject ────────────────────────────────────────

  const handleApprove = async (entryId: string) => {
    setApprovingId(entryId);
    const res = await api.post<TimeEntry>(`/api/time-entries/${entryId}/approve`);
    if (res.ok) {
      setEntries((prev) =>
        prev.map((e) =>
          e.id === entryId
            ? { ...e, status: "approved" as TimeEntryStatus, approvedBy: user?.name, approvedAt: new Date().toISOString() }
            : e,
        ),
      );
      // Refresh pending count
      if (pendingCount > 0) setPendingCount((c) => c - 1);
    } else {
      setClockError(res.error ?? "Failed to approve entry");
    }
    setApprovingId(null);
  };

  const handleReject = async (entryId: string) => {
    setApprovingId(entryId);
    const res = await api.post<TimeEntry>(`/api/time-entries/${entryId}/reject`);
    if (res.ok) {
      setEntries((prev) =>
        prev.map((e) =>
          e.id === entryId ? { ...e, status: "rejected" as TimeEntryStatus } : e,
        ),
      );
      if (pendingCount > 0) setPendingCount((c) => c - 1);
    } else {
      setClockError(res.error ?? "Failed to reject entry");
    }
    setApprovingId(null);
  };

  // ── Sample data for when the backend is not available ───────

  const hasRealData = entries.length > 0 || activeClock;

  // ── Render ──────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Time Tracking</h1>
          <p className="mt-1 text-sm text-slate-500">
            Clock in/out, view timesheets, and manage employee hours
          </p>
        </div>
      </div>

      {/* Clock In/Out Banner */}
      <Card
        className={
          activeClock
            ? "border-emerald-300 bg-emerald-50"
            : "border-amber-300 bg-amber-50"
        }
      >
        <CardContent className="flex flex-wrap items-center justify-between gap-4 py-6">
          <div className="flex items-center gap-4">
            {/* Status indicator */}
            <div
              className={`flex h-16 w-16 items-center justify-center rounded-full ${
                activeClock ? "bg-emerald-200" : "bg-amber-200"
              }`}
            >
              {activeClock ? (
                <svg className="h-8 w-8 text-emerald-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              ) : (
                <svg className="h-8 w-8 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              )}
            </div>

            {/* Elapsed time */}
            <div>
              <p className="text-sm font-medium text-slate-600">
                {activeClock ? "Clocked In" : "Not Clocked In"}
              </p>
              <p className="text-3xl font-bold tracking-tight text-slate-900">
                {activeClock ? formatElapsed(elapsed) : "00:00:00"}
              </p>
              {activeClock?.projectName && (
                <p className="mt-0.5 text-xs text-slate-500">
                  Project: {activeClock.projectName}
                </p>
              )}
            </div>
          </div>

          {/* Right side: GPS + Clock button */}
          <div className="flex flex-col items-end gap-2">
            {/* GPS Status */}
            {!activeClock && (
              <button
                type="button"
                onClick={() => captureGps()}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  gpsStatus === "success"
                    ? "bg-emerald-100 text-emerald-700"
                    : gpsStatus === "fetching"
                      ? "bg-blue-100 text-blue-700"
                      : gpsStatus === "error"
                        ? "bg-red-100 text-red-700"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
                disabled={gpsStatus === "fetching" || clockLoading}
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {gpsStatus === "fetching"
                  ? "Getting GPS..."
                  : gpsStatus === "success"
                    ? "GPS Captured"
                    : gpsStatus === "error"
                      ? "GPS Unavailable"
                      : "Capture GPS"}
              </button>
            )}

            {/* Project selector (before clock-in) */}
            {!activeClock && (
              <Select
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                options={PROJECT_OPTIONS}
                className="w-48"
              />
            )}

            {/* Clock In/Out Button */}
            {activeClock ? (
              <Button
                variant="danger"
                size="lg"
                onClick={handleClockOut}
                disabled={clockLoading}
                className="min-w-[140px]"
              >
                {clockLoading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Clocking Out...
                  </>
                ) : (
                  <>
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
                    </svg>
                    Clock Out
                  </>
                )}
              </Button>
            ) : (
              <Button
                variant="primary"
                size="lg"
                onClick={handleClockIn}
                disabled={clockLoading}
                className="min-w-[140px]"
              >
                {clockLoading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Clocking In...
                  </>
                ) : (
                  <>
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Clock In
                  </>
                )}
              </Button>
            )}

            {/* Clock error */}
            {clockError && <p className="text-xs text-red-600">{clockError}</p>}
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">Hours Tracked Today</p>
            <p className="text-3xl font-bold text-slate-900">
              {todayHours > 0 ? todayHours.toFixed(1) : "—"}
            </p>
            <p className="text-xs text-slate-400">
              {employeesClockedIn} employee{employeesClockedIn !== 1 ? "s" : ""} clocked in
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">This Week</p>
            <p className="text-3xl font-bold text-slate-900">
              {weeklySummary ? weeklySummary.total.toFixed(1) : "—"}
            </p>
            <p className="text-xs text-slate-400">
              {weeklySummary
                ? `${formatHours(weeklySummary.regular)} regular · ${formatHours(weeklySummary.overtime)} OT`
                : "Loading..."}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-5 text-center">
            <p className="text-sm text-slate-500">Pending Approval</p>
            <p className="text-3xl font-bold text-amber-600">{pendingCount}</p>
            <p className="text-xs text-slate-400">
              {pendingCount === 1 ? "Timesheet to review" : "Timesheets to review"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Weekly Breakdown (if available) */}
      {weeklySummary && weeklySummary.days.length > 0 && (
        <Card>
          <CardHeader>
            <h2 className="text-lg font-semibold text-slate-900">Weekly Breakdown</h2>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {weeklySummary.days.map((day) => {
                const dayLabel = new Date(day.date + "T00:00:00").toLocaleDateString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                });
                const total = day.regular + day.overtime;
                const maxHours = 12;
                const pct = Math.min((total / maxHours) * 100, 100);

                return (
                  <div key={day.date} className="flex items-center gap-3">
                    <span className="w-28 text-right text-xs font-medium text-slate-600">
                      {dayLabel}
                    </span>
                    <div className="flex-1">
                      <div className="h-3 rounded-full bg-slate-200">
                        <div
                          className={`h-3 rounded-full ${
                            day.overtime > 0 ? "bg-amber-400" : "bg-emerald-400"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <span className="w-20 text-right text-xs font-medium text-slate-700">
                      {formatHours(total)}
                    </span>
                    {day.overtime > 0 && (
                      <Badge variant="warning">{formatHours(day.overtime)} OT</Badge>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Timesheet Filters */}
      <Card>
        <CardContent>
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[140px] flex-1">
              <Input
                label="From Date"
                type="date"
                value={filters.dateFrom ?? ""}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, dateFrom: e.target.value, page: 1 }))
                }
              />
            </div>
            <div className="min-w-[140px] flex-1">
              <Input
                label="To Date"
                type="date"
                value={filters.dateTo ?? ""}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, dateTo: e.target.value, page: 1 }))
                }
              />
            </div>
            <div className="w-44">
              <Select
                label="Project"
                value={filters.projectId}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, projectId: e.target.value, page: 1 }))
                }
                options={PROJECT_OPTIONS}
              />
            </div>
            <div className="w-44">
              <Select
                label="Employee"
                value={filters.employeeId}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, employeeId: e.target.value, page: 1 }))
                }
                options={EMPLOYEE_OPTIONS}
              />
            </div>
            <div className="w-36">
              <Select
                label="Status"
                value={filters.status}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    status: e.target.value as TimeEntryStatus | "",
                    page: 1,
                  }))
                }
                options={STATUS_OPTIONS}
              />
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setFilters({
                  dateFrom: getWeekStart(),
                  dateTo: getWeekEnd(),
                  projectId: "",
                  employeeId: "",
                  status: "",
                  page: 1,
                  limit: 50,
                })
              }
            >
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Time Entries Table */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-slate-900">
            Time Entries ({pagination.total})
          </h2>
        </CardHeader>
        <CardContent>
          {entriesLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-300 border-t-amber-600" />
              <span className="ml-3 text-sm text-slate-500">Loading entries...</span>
            </div>
          ) : entriesError ? (
            <div className="py-12 text-center">
              <p className="text-sm text-red-700">{entriesError}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={fetchEntries}>
                Retry
              </Button>
            </div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-slate-500">No time entries found for the selected filters</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                      <th className="pb-3 pr-4">Employee</th>
                      <th className="pb-3 pr-4">Project</th>
                      <th className="pb-3 pr-4">Date</th>
                      <th className="pb-3 pr-4">Clock In</th>
                      <th className="pb-3 pr-4">Clock Out</th>
                      <th className="pb-3 pr-4 text-right">Hours</th>
                      <th className="pb-3 pr-4 text-right">OT</th>
                      <th className="pb-3 pr-4">Status</th>
                      {isManager && <th className="pb-3">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => {
                      const clockInDate = new Date(entry.clockIn);
                      const clockOutDate = entry.clockOut ? new Date(entry.clockOut) : null;
                      const dateStr = clockInDate.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      });
                      const inStr = clockInDate.toLocaleTimeString("en-US", {
                        hour: "numeric",
                        minute: "2-digit",
                      });
                      const outStr = clockOutDate
                        ? clockOutDate.toLocaleTimeString("en-US", {
                            hour: "numeric",
                            minute: "2-digit",
                          })
                        : "—";

                      return (
                        <tr key={entry.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                          <td className="py-3 pr-4 font-medium text-slate-900">
                            {entry.employeeName ?? "—"}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">
                            {entry.projectName ?? "—"}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">{dateStr}</td>
                          <td className="py-3 pr-4 text-slate-600">{inStr}</td>
                          <td className="py-3 pr-4 text-slate-600">{outStr}</td>
                          <td className="py-3 pr-4 text-right text-slate-900">
                            {entry.totalHours !== undefined ? entry.totalHours.toFixed(1) : "—"}
                          </td>
                          <td className="py-3 pr-4 text-right">
                            {(entry.overtimeHours ?? 0) > 0 ? (
                              <span className="font-medium text-amber-600">
                                {entry.overtimeHours?.toFixed(1)}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 pr-4">
                            <Badge variant={STATUS_VARIANTS[entry.status]}>
                              {entry.status}
                            </Badge>
                          </td>
                          {isManager && (
                            <td className="py-3">
                              {entry.status === "pending" ? (
                                <div className="flex gap-1.5">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleApprove(entry.id)}
                                    disabled={approvingId === entry.id}
                                    className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                                  >
                                    {approvingId === entry.id ? (
                                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
                                    ) : (
                                      "Approve"
                                    )}
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleReject(entry.id)}
                                    disabled={approvingId === entry.id}
                                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                  >
                                    Reject
                                  </Button>
                                </div>
                              ) : entry.status === "approved" && entry.approvedBy ? (
                                <span className="text-xs text-slate-400">
                                  by {entry.approvedBy}
                                </span>
                              ) : (
                                <span className="text-xs text-slate-300">—</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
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
    </div>
  );
}