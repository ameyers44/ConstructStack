import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";

export const Route = createFileRoute("/dashboard")({
  component: DashboardPage,
});

function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Overview of your construction projects and company metrics
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Active Projects"
          value="12"
          subtitle="3 behind schedule"
          trend="up"
        />
        <KpiCard
          title="Total Revenue (MTD)"
          value="$847,200"
          subtitle="+12.5% vs last month"
          trend="up"
        />
        <KpiCard
          title="Employees on Site"
          value="48"
          subtitle="6 out sick today"
          trend="down"
        />
        <KpiCard
          title="Pending Invoices"
          value="$234,500"
          subtitle="8 invoices due"
          trend="neutral"
        />
      </div>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold text-slate-900">
            Recent Activity
          </h2>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[
              {
                action: "Timesheet approved",
                user: "Mike Kowalski",
                project: "Harbor View Condos",
                time: "12 min ago",
              },
              {
                action: "Invoice #INV-0247 paid",
                user: "Sarah Chen",
                project: "Oak Street Renovation",
                time: "1 hour ago",
              },
              {
                action: "New estimate created",
                user: "Tom Rivera",
                project: "Westside Commercial",
                time: "2 hours ago",
              },
              {
                action: "Change order approved",
                user: "Jen Park",
                project: "Riverside Apartments",
                time: "4 hours ago",
              },
              {
                action: "Payroll run completed",
                user: "Lisa Thompson",
                project: "All Projects",
                time: "6 hours ago",
              },
            ].map((item, i) => (
              <div
                key={i}
                className="flex items-center justify-between border-b border-slate-100 pb-3 last:border-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {item.action}
                  </p>
                  <p className="text-xs text-slate-500">
                    {item.user} · {item.project}
                  </p>
                </div>
                <span className="text-xs text-slate-400">{item.time}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  trend,
}: {
  title: string;
  value: string;
  subtitle: string;
  trend: "up" | "down" | "neutral";
}) {
  const trendColors = {
    up: "text-emerald-600",
    down: "text-red-600",
    neutral: "text-slate-500",
  };

  return (
    <Card>
      <CardContent>
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
        <p className={`mt-1 text-xs ${trendColors[trend]}`}>{subtitle}</p>
      </CardContent>
    </Card>
  );
}