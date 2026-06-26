# ConstructStack Database Schema

## Overview

PostgreSQL 16 schema for a multi-tenant construction management platform.
Every business table has a `company_id` column for tenant isolation.

## Entity Relationships

```
companies (tenant root)
  ├── users (login credentials, can be multiple per company)
  ├── employees (field/office workers with pay rates)
  │     ├── time_entries (clock-in/out with GPS every 5 min)
  │     └── hr_documents (W-4, I-9, certifications, contracts)
  ├── projects (construction projects)
  │     ├── job_cost_codes (cost breakdown structure)
  │     ├── invoices (AIA + standard AR)
  │     ├── estimates (bids/proposals → can become projects)
  │     └── project_assignments (employees assigned to project)
```

## Job Costing Design

### Core Concept
Job costing tracks costs (labor, materials, equipment, subcontracts) against specific cost codes within a project. This lets construction companies know exactly how profitable each phase of a project is.

### How it Works

1. **Projects** have a tree of **Job Cost Codes** (e.g., "01-100 Site Prep", "02-210 Foundation")
2. **Time Entries** are charged to a specific `job_cost_code_id` (plus `project_id`)
3. **Labor Burden** is calculated at compute time:
   - `gross_labor_cost = total_hours × employee.pay_rate`
   - `burdened_labor_cost = gross_labor_cost × company.labor_burden_multiplier`
   - Default multiplier is 1.25x (covers workers' comp, payroll taxes, insurance, PTO, etc.)

### Job Costing Query Pattern (example)

```sql
SELECT
  jcc.code,
  jcc.name,
  SUM(te.total_hours) AS total_hours,
  SUM(te.total_hours * e.pay_rate) AS gross_labor_cost,
  SUM(te.total_hours * e.pay_rate * c.labor_burden_multiplier::numeric) AS burdened_labor_cost
FROM time_entries te
JOIN employees e ON e.id = te.employee_id
JOIN job_cost_codes jcc ON jcc.id = te.job_cost_code_id
JOIN companies c ON c.id = te.company_id
WHERE te.project_id = $1
  AND te.status = 'approved'
  AND te.deleted_at IS NULL
GROUP BY jcc.code, jcc.name
ORDER BY jcc.code;
```

### Overtime Handling
- Time entries track `total_hours` and `overtime_hours` separately
- Overtime is computed as: hours worked > 40/week (or state-specific rules)
- Overtime pay: `overtime_hours × pay_rate × company.default_overtime_multiplier (default 1.5x)`

## Key Indexes

- Time entries have composite indexes on `(company_id, clock_in, clock_out)` for date-range reporting
- Time entries indexed by `(employee_id, clock_in)` for payroll periods
- Time entries indexed by `(project_id, clock_in)` for job cost reports
- All foreign keys are indexed

## Soft Deletes

All business tables use `deleted_at TIMESTAMP` for soft deletion.
Queries should always filter `WHERE deleted_at IS NULL` unless specifically including deleted records.

## Multi-tenancy

Every business data table has `company_id UUID NOT NULL REFERENCES companies(id)`.
All application queries MUST filter by the authenticated user's company_id.

## Schema Evolution

Migrations are managed through Drizzle Kit:
```bash
# Generate migration from schema changes
bun run db:generate

# Apply migrations
bun run db:migrate

# View/edit data in Drizzle Studio
bun run db:studio
```