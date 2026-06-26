# ConstructStack Server

Backend API for ConstructStack — an all-in-one construction management platform.

## Tech Stack

- **Runtime**: Node.js 22 + TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL 16
- **ORM**: Drizzle ORM
- **Auth**: JWT (access + refresh tokens)

## Quick Start

### Prerequisites

- Docker and Docker Compose (recommended)
- OR Node.js 22+ and PostgreSQL 16

### Option 1: Docker Compose (Recommended)

```bash
# Clone and start everything
docker compose up -d

# Run database migrations
docker compose exec backend npx drizzle-kit push

# Seed demo data
docker compose exec backend npx tsx src/db/seed.ts

# The API is now running at http://localhost:3001
```

### Option 2: Manual Setup

```bash
# 1. Install dependencies
npm install

# 2. Set up PostgreSQL and create a database called 'constructstack'

# 3. Copy and configure environment
cp .env.example .env
# Edit .env with your DATABASE_URL

# 4. Push schema to database
npx drizzle-kit push

# 5. (Optional) Seed demo data
npm run db:seed

# 6. Start development server
npm run dev
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/register | Register company + admin |
| POST | /api/auth/login | Login |
| POST | /api/auth/refresh | Refresh access token |
| POST | /api/auth/logout | Logout |
| GET | /api/auth/me | Current user profile |
| GET/POST | /api/projects | List/Create projects |
| GET/PATCH/DELETE | /api/projects/:id | Single project CRUD |
| POST/GET | /api/projects/:pid/cost-codes | Cost code CRUD |
| PATCH/DELETE | /api/cost-codes/:id | Single cost code |
| POST | /api/time-entries/clock-in | Clock in with GPS |
| POST | /api/time-entries/:id/clock-out | Clock out |
| GET | /api/time-entries | List time entries |
| POST | /api/time-entries/:id/approve | Approve/reject |
| POST | /api/time-entries/:id/breadcrumbs | Add GPS breadcrumb |
| GET/POST | /api/employees | List/Create employees |
| GET/PATCH/DELETE | /api/employees/:id | Single employee |
| POST/GET | /api/hr/documents | HR document CRUD |
| GET/POST | /api/estimates | List/Create estimates |
| POST | /api/estimates/:id/convert | Convert to project |
| POST/GET | /api/estimates/:id/line-items | Line items |
| GET/POST | /api/invoices | List/Create invoices |
| PATCH | /api/invoices/:id | Update status |
| POST | /api/payroll/report | Preview payroll |
| POST | /api/payroll/finalize | Run payroll |
| GET | /api/reports/job-costing | Cost summary by project |
| GET | /api/reports/job-costing/:id | Cost code breakdown |
| GET | /api/reports/job-costing/employees | Employee costs |
| GET | /api/reports/wip | WIP report |

## Scripts

```bash
npm run dev        # Start dev server with hot-reload
npm run build      # Compile TypeScript
npm start          # Start compiled production server
npm run db:seed    # Seed demo data
npm run db:push    # Push schema to database
npm run db:studio  # Open Drizzle Studio
```