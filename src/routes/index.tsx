import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

// ─── Feature data ────────────────────────────────────────────────

const FEATURES = [
  {
    icon: (
      <svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
    title: "AIA Billing Lifecycle",
    subtitle: "Master the AIA G702/G703",
    description: "Generate professional applications for payment in minutes, not hours. Retention and schedule of values are tracked automatically.",
    color: "amber",
  },
  {
    icon: (
      <svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
    title: "GPS Time Tracking",
    subtitle: "Field-to-Payroll Automation",
    description: "See where your crews are in real-time. Approved hours flow directly into payroll with overtime and labor burden calculated instantly.",
    color: "emerald",
  },
  {
    icon: (
      <svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
      </svg>
    ),
    title: "Job Costing & WIP",
    subtitle: "Budget vs. Actuals in Real-Time",
    description: "Turn accepted bids into live projects with one click. Track budget vs. actuals from day one with real-time cost code breakdowns.",
    color: "amber",
  },
  {
    icon: (
      <svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    title: "Payroll Engine",
    subtitle: "Full Payroll with Burden",
    description: "Process payroll with regular and overtime hours, employer burden calculations, and direct integration with time tracking and job costing.",
    color: "emerald",
  },
  {
    icon: (
      <svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
    title: "HR & Compliance",
    subtitle: "Employee Document Management",
    description: "Never miss an insurance expiry or certification renewal again. All employee records are stored securely with their pay history.",
    color: "amber",
  },
  {
    icon: (
      <svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
      </svg>
    ),
    title: "Estimates & Bids",
    subtitle: "Bid-to-Project Pipeline",
    description: "Manage the full bid lifecycle from draft to sent, accepted, and converted. Kanban pipeline view keeps your sales process organized.",
    color: "emerald",
  },
];

const PAIN_POINTS = [
  {
    emoji: "🔐",
    title: "Too Many Logins",
    description: "Frustrated by switching between spreadsheets, time tracking apps, and accounting software?",
  },
  {
    emoji: "🔗",
    title: "Data Silos",
    description: "Tired of re-keying the same estimate data into your invoicing system?",
  },
  {
    emoji: "📋",
    title: "Compliance Stress",
    description: "Worried about AIA G702/G703 accuracy or labor burden calculations?",
  },
];

function LandingPage() {
  return (
    <div className="min-h-dvh bg-white">
      {/* ─── Navigation Bar ──────────────────────────────────── */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-sm font-bold text-white">
              CS
            </div>
            <span className="text-lg font-bold text-slate-900">ConstructStack</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/dashboard">
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Button size="sm">Get Started</Button>
          </div>
        </div>
      </header>

      {/* ─── Hero Section ────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900">
        {/* Background pattern */}
        <div className="absolute inset-0 opacity-5">
          <div className="h-full w-full" style={{
            backgroundImage: `radial-gradient(circle at 25% 25%, #f59e0b 1px, transparent 1px), radial-gradient(circle at 75% 75%, #f59e0b 1px, transparent 1px)`,
            backgroundSize: '60px 60px',
          }} />
        </div>

        <div className="relative mx-auto max-w-7xl px-6 py-24 sm:py-32 lg:py-40">
          <div className="mx-auto max-w-3xl text-center">
            {/* Badge */}
            <div className="mb-6 flex justify-center">
              <Badge variant="warning" className="bg-amber-900/50 text-amber-300 ring-amber-700 px-4 py-1.5 text-xs font-medium">
                All-in-One Construction Management
              </Badge>
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              The All-In-One Back Office for{" "}
              <span className="text-amber-400">Construction</span>.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-300 sm:text-xl">
              Stop juggling 5 different apps. Manage bids, GPS time tracking, AIA billing,
              and payroll in one unified platform built for commercial and residential contractors.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Button size="lg" className="min-w-[180px] bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold text-base">
                Get Started
              </Button>
              <Button size="lg" variant="outline" className="min-w-[180px] border-slate-600 text-slate-200 hover:bg-slate-800 text-base">
                Watch Demo
              </Button>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              No credit card required &middot; Free 14-day trial
            </p>
          </div>
        </div>

        {/* Wave divider */}
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white to-transparent" />
      </section>

      {/* ─── Pain Points Section ─────────────────────────────── */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold text-slate-900 sm:text-4xl">
              Tired of app fatigue?
            </h2>
            <p className="mt-4 text-lg text-slate-500">
              You&apos;re not alone. Construction owners tell us the same frustrations.
            </p>
          </div>
          <div className="mt-16 grid gap-8 sm:grid-cols-3">
            {PAIN_POINTS.map((point) => (
              <div
                key={point.title}
                className="group relative rounded-2xl border border-slate-200 bg-white p-8 shadow-sm transition-all hover:shadow-md hover:border-amber-200"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-2xl">
                  {point.emoji}
                </div>
                <h3 className="text-lg font-semibold text-slate-900">{point.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {point.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Features Section ────────────────────────────────── */}
      <section className="bg-slate-50 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold text-slate-900 sm:text-4xl">
              Everything you need. Nothing you don&apos;t.
            </h2>
            <p className="mt-4 text-lg text-slate-500">
              Six integrated modules that work together seamlessly.
            </p>
          </div>
          <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const isAmber = feature.color === "amber";
              return (
                <div
                  key={feature.title}
                  className={`group rounded-2xl border p-6 transition-all hover:shadow-lg ${
                    isAmber
                      ? "border-amber-100 bg-white hover:border-amber-300"
                      : "border-emerald-100 bg-white hover:border-emerald-300"
                  }`}
                >
                  <div
                    className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${
                      isAmber ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {feature.icon}
                  </div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    {feature.subtitle}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-slate-900">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── Testimonials ────────────────────────────────────── */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-3xl">
            <div className="relative rounded-2xl border border-slate-200 bg-slate-50 p-8 sm:p-12">
              <div className="absolute -top-3 left-8 flex h-8 w-8 items-center justify-center rounded-full bg-amber-500 text-lg font-bold text-white">
                &ldquo;
              </div>
              <blockquote className="text-lg leading-relaxed text-slate-700 sm:text-xl">
                ConstructStack replaced Procore, TSheets, and three separate spreadsheets for
                us. It&apos;s the first time our field and office are actually on the same page.
              </blockquote>
              <div className="mt-6 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-700">
                  MR
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Michael R.</p>
                  <p className="text-xs text-slate-500">General Contractor</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Statistics Bar ──────────────────────────────────── */}
      <section className="border-y border-slate-200 bg-white py-12">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid gap-8 sm:grid-cols-4">
            {[
              { value: "5+", label: "Apps Replaced" },
              { value: "60%", label: "Less Admin Time" },
              { value: "24/7", label: "GPS Crew Tracking" },
              { value: "1", label: "Unified Platform" },
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <p className="text-3xl font-bold text-amber-600">{stat.value}</p>
                <p className="mt-1 text-sm text-slate-500">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA Section ─────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-amber-900 py-20 sm:py-28">
        <div className="absolute inset-0 opacity-10">
          <div className="h-full w-full" style={{
            backgroundImage: `linear-gradient(45deg, #f59e0b 1px, transparent 1px)`,
            backgroundSize: '40px 40px',
          }} />
        </div>
        <div className="relative mx-auto max-w-3xl px-6 text-center">
          <h2 className="text-3xl font-bold text-white sm:text-4xl">
            Ready to build more and manage less?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-slate-300">
            Join hundreds of contractors who&apos;ve streamlined their operations with ConstructStack.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Button size="lg" className="min-w-[220px] bg-amber-500 hover:bg-amber-600 text-slate-900 font-bold text-base">
              Start Your Free Trial Today
            </Button>
          </div>
          <p className="mt-4 text-xs text-slate-400">
            Free 14-day trial &middot; No credit card required &middot; Cancel anytime
          </p>
        </div>
      </section>

      {/* ─── Footer ──────────────────────────────────────────── */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-12">
          <div className="grid gap-8 sm:grid-cols-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-xs font-bold text-white">
                  CS
                </div>
                <span className="text-base font-bold text-slate-900">ConstructStack</span>
              </div>
              <p className="mt-3 text-sm text-slate-500">
                The all-in-one back office for construction. Built for contractors, by contractors.
              </p>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Product</h4>
              <ul className="mt-4 space-y-2">
                {["Features", "Pricing", "Integrations", "Demo"].map((item) => (
                  <li key={item}>
                    <a href="#" className="text-sm text-slate-500 hover:text-amber-600 transition-colors">{item}</a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Company</h4>
              <ul className="mt-4 space-y-2">
                {["About", "Blog", "Contact", "Privacy Policy"].map((item) => (
                  <li key={item}>
                    <a href="#" className="text-sm text-slate-500 hover:text-amber-600 transition-colors">{item}</a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-12 border-t border-slate-100 pt-6 text-center text-xs text-slate-400">
            &copy; {new Date().getFullYear()} ConstructStack. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}