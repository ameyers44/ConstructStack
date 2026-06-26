-- ConstructStack Initial Schema
-- PostgreSQL 16 Migration
-- Generated: 2026-06-26

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ===== COMPANIES (Multi-tenant root) =====
CREATE TABLE IF NOT EXISTS companies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  address TEXT,
  phone VARCHAR(20),
  email VARCHAR(255),
  logo_url TEXT,
  tax_id VARCHAR(50),
  labor_burden_multiplier TEXT DEFAULT '1.25' NOT NULL,
  default_overtime_multiplier TEXT DEFAULT '1.5' NOT NULL,
  settings TEXT,
  is_active BOOLEAN DEFAULT true NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL
);

-- ===== USERS (Login credentials) =====
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'admin',
  is_active BOOLEAN DEFAULT true NOT NULL,
  last_login_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL
);

-- ===== REFRESH TOKENS (JWT auth) =====
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token VARCHAR(255) NOT NULL UNIQUE,
  expires_at TIMESTAMP NOT NULL,
  revoked_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

-- ===== EMPLOYEES (Workers in field/office) =====
CREATE TABLE IF NOT EXISTS employees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_code VARCHAR(50),
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(20),
  address TEXT,
  role VARCHAR(50) NOT NULL DEFAULT 'employee',
  employment_type VARCHAR(30) DEFAULT 'hourly',
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  hire_date DATE,
  termination_date DATE,
  pay_rate NUMERIC(10,2) NOT NULL,
  pay_rate_type VARCHAR(20) NOT NULL DEFAULT 'hourly',
  overtime_eligible BOOLEAN DEFAULT true NOT NULL,
  gps_tracking_enabled BOOLEAN DEFAULT true NOT NULL,
  ssn_last_four VARCHAR(4),
  emergency_contact JSONB,
  created_by UUID,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL,
  deleted_at TIMESTAMP
);

-- ===== PROJECTS =====
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  project_number VARCHAR(50),
  description TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'planning',
  address TEXT,
  city VARCHAR(100),
  state VARCHAR(50),
  zip_code VARCHAR(20),
  client_name VARCHAR(255),
  client_contact VARCHAR(255),
  client_email VARCHAR(255),
  client_phone VARCHAR(20),
  contract_amount NUMERIC(12,2),
  estimated_cost NUMERIC(12,2),
  retention_percent NUMERIC(5,2) DEFAULT 10.00,
  start_date DATE,
  estimated_end_date DATE,
  actual_end_date DATE,
  allow_mobile_time_tracking BOOLEAN DEFAULT true NOT NULL,
  require_gps_on_clock_in BOOLEAN DEFAULT true NOT NULL,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL,
  deleted_at TIMESTAMP
);

-- ===== PROJECT ASSIGNMENTS (M2M: employees <-> projects) =====
CREATE TABLE IF NOT EXISTS project_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  role VARCHAR(50),
  hourly_rate_override NUMERIC(10,2),
  assigned_at TIMESTAMP DEFAULT NOW() NOT NULL
);

-- ===== JOB COST CODES (Core to job costing) =====
CREATE TABLE IF NOT EXISTS job_cost_codes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  code VARCHAR(50) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  cost_type VARCHAR(50) NOT NULL,
  is_billable BOOLEAN DEFAULT true NOT NULL,
  budget_amount NUMERIC(12,2),
  budget_hours NUMERIC(10,2),
  parent_code_id UUID,
  sort_order NUMERIC(5,0) DEFAULT 0,
  is_active BOOLEAN DEFAULT true NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL,
  deleted_at TIMESTAMP,
  UNIQUE(project_id, code)
);

-- ===== TIME ENTRIES (With GPS) =====
CREATE TABLE IF NOT EXISTS time_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  job_cost_code_id UUID REFERENCES job_cost_codes(id) ON DELETE SET NULL,
  clock_in TIMESTAMP NOT NULL,
  clock_out TIMESTAMP,
  total_hours NUMERIC(8,2),
  overtime_hours NUMERIC(8,2) DEFAULT 0,
  clock_in_lat NUMERIC(10,7),
  clock_in_lng NUMERIC(10,7),
  clock_in_accuracy NUMERIC(6,2),
  clock_out_lat NUMERIC(10,7),
  clock_out_lng NUMERIC(10,7),
  clock_out_accuracy NUMERIC(6,2),
  gps_breadcrumbs JSONB DEFAULT '[]'::jsonb,
  note TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  approved_by UUID,
  approved_at TIMESTAMP,
  rejection_reason TEXT,
  is_paid BOOLEAN DEFAULT false NOT NULL,
  paid_in_payroll_id UUID,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL,
  deleted_at TIMESTAMP
);

-- ===== INVOICES (AIA + Standard AR) =====
CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  invoice_number VARCHAR(100) NOT NULL,
  invoice_type VARCHAR(20) NOT NULL DEFAULT 'standard',
  bill_to_name VARCHAR(255) NOT NULL,
  bill_to_address TEXT,
  bill_to_email VARCHAR(255),
  invoice_date DATE NOT NULL,
  due_date DATE NOT NULL,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(12,2) DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL,
  amount_paid NUMERIC(12,2) DEFAULT 0,
  balance_due NUMERIC(12,2) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  aia_application_number NUMERIC(5,0),
  aia_contract_sum NUMERIC(12,2),
  aia_previous_completed NUMERIC(12,2),
  aia_this_period NUMERIC(12,2),
  aia_total_completed NUMERIC(12,2),
  aia_retention_percent NUMERIC(5,2),
  aia_retention_amount NUMERIC(12,2),
  aia_net_due NUMERIC(12,2),
  notes TEXT,
  terms TEXT,
  stripe_payment_intent_id VARCHAR(255),
  sent_at TIMESTAMP,
  paid_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL,
  deleted_at TIMESTAMP
);

-- ===== INVOICE LINE ITEMS (Schedule of Values) =====
CREATE TABLE IF NOT EXISTS invoice_line_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  job_cost_code_id UUID,
  line_number NUMERIC(5,0),
  description TEXT NOT NULL,
  quantity NUMERIC(10,2),
  unit_price NUMERIC(12,2),
  amount NUMERIC(12,2) NOT NULL,
  aia_scheduled_value NUMERIC(12,2),
  aia_previous_work_completed NUMERIC(12,2),
  aia_work_completed_this_period NUMERIC(12,2),
  aia_materials_stored NUMERIC(12,2),
  aia_total_completed_to_date NUMERIC(12,2),
  aia_balance_to_finish NUMERIC(12,2),
  sort_order NUMERIC(5,0) DEFAULT 0
);

-- ===== ESTIMATES / BIDS =====
CREATE TABLE IF NOT EXISTS estimates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  estimate_number VARCHAR(100) NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  type VARCHAR(30) NOT NULL DEFAULT 'bid',
  client_name VARCHAR(255) NOT NULL,
  client_email VARCHAR(255),
  client_phone VARCHAR(20),
  client_address TEXT,
  project_address TEXT,
  project_city VARCHAR(100),
  project_state VARCHAR(50),
  project_zip_code VARCHAR(20),
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax_percent NUMERIC(5,2) DEFAULT 0,
  tax_amount NUMERIC(12,2) DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL,
  markup_percent NUMERIC(5,2) DEFAULT 0,
  markup_amount NUMERIC(12,2) DEFAULT 0,
  valid_until DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  sent_at TIMESTAMP,
  accepted_at TIMESTAMP,
  rejected_at TIMESTAMP,
  rejection_reason TEXT,
  converted_to_project_id UUID,
  notes TEXT,
  terms TEXT,
  created_by UUID,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL,
  deleted_at TIMESTAMP
);

-- ===== ESTIMATE LINE ITEMS =====
CREATE TABLE IF NOT EXISTS estimate_line_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  estimate_id UUID NOT NULL REFERENCES estimates(id) ON DELETE CASCADE,
  line_number NUMERIC(5,0),
  description TEXT NOT NULL,
  cost_type VARCHAR(50) NOT NULL,
  quantity NUMERIC(10,2),
  unit_type VARCHAR(50),
  unit_cost NUMERIC(12,2),
  total_cost NUMERIC(12,2) NOT NULL,
  markup_percent NUMERIC(5,2),
  total_price NUMERIC(12,2) NOT NULL,
  notes TEXT,
  sort_order NUMERIC(5,0) DEFAULT 0
);

-- ===== HR DOCUMENTS =====
CREATE TABLE IF NOT EXISTS hr_documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  document_type VARCHAR(50) NOT NULL,
  document_name VARCHAR(255) NOT NULL,
  description TEXT,
  file_name VARCHAR(255) NOT NULL,
  file_size NUMERIC(10,0),
  mime_type VARCHAR(100),
  storage_path TEXT NOT NULL,
  storage_provider VARCHAR(50) DEFAULT 'local' NOT NULL,
  category VARCHAR(100),
  tags JSONB DEFAULT '[]'::jsonb,
  issue_date DATE,
  expiry_date DATE,
  is_expired BOOLEAN DEFAULT false,
  is_verified BOOLEAN DEFAULT false NOT NULL,
  verified_by UUID,
  verified_at TIMESTAMP,
  version NUMERIC(5,0) DEFAULT 1 NOT NULL,
  previous_version_id UUID,
  uploaded_by UUID NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL,
  deleted_at TIMESTAMP
);

-- ===== INDEXES =====
-- Companies
CREATE INDEX idx_companies_slug ON companies(slug);

-- Users
CREATE INDEX idx_users_company_id ON users(company_id);
CREATE INDEX idx_users_email ON users(email);

-- Employees
CREATE INDEX idx_employees_company_id ON employees(company_id);
CREATE INDEX idx_employees_status ON employees(company_id, status);
CREATE INDEX idx_employees_company_role ON employees(company_id, role);

-- Projects
CREATE INDEX idx_projects_company_id ON projects(company_id);
CREATE INDEX idx_projects_status ON projects(company_id, status);
CREATE INDEX idx_projects_client ON projects(company_id, client_name);

-- Project Assignments
CREATE INDEX idx_project_assignments_project ON project_assignments(project_id);
CREATE INDEX idx_project_assignments_employee ON project_assignments(employee_id);

-- Job Cost Codes
CREATE INDEX idx_job_cost_codes_project ON job_cost_codes(project_id);
CREATE INDEX idx_job_cost_codes_company ON job_cost_codes(company_id);
CREATE INDEX idx_job_cost_codes_code ON job_cost_codes(project_id, code);

-- Time Entries (critical for job costing queries)
CREATE INDEX idx_time_entries_company ON time_entries(company_id);
CREATE INDEX idx_time_entries_employee ON time_entries(employee_id);
CREATE INDEX idx_time_entries_project ON time_entries(project_id);
CREATE INDEX idx_time_entries_job_cost_code ON time_entries(job_cost_code_id);
CREATE INDEX idx_time_entries_date_range ON time_entries(company_id, clock_in, clock_out);
CREATE INDEX idx_time_entries_status ON time_entries(company_id, status);
CREATE INDEX idx_time_entries_employee_date ON time_entries(employee_id, clock_in);
CREATE INDEX idx_time_entries_project_date ON time_entries(project_id, clock_in);

-- Invoices
CREATE INDEX idx_invoices_company ON invoices(company_id);
CREATE INDEX idx_invoices_project ON invoices(project_id);
CREATE INDEX idx_invoices_status ON invoices(company_id, status);
CREATE INDEX idx_invoices_date ON invoices(company_id, invoice_date);
CREATE INDEX idx_invoices_number ON invoices(company_id, invoice_number);

-- Invoice Line Items
CREATE INDEX idx_invoice_line_items_invoice ON invoice_line_items(invoice_id);

-- Estimates
CREATE INDEX idx_estimates_company ON estimates(company_id);
CREATE INDEX idx_estimates_status ON estimates(company_id, status);
CREATE INDEX idx_estimates_client ON estimates(company_id, client_name);

-- HR Documents
CREATE INDEX idx_hr_documents_company ON hr_documents(company_id);
CREATE INDEX idx_hr_documents_employee ON hr_documents(employee_id);
CREATE INDEX idx_hr_documents_type ON hr_documents(company_id, document_type);
CREATE INDEX idx_hr_documents_expiry ON hr_documents(company_id, expiry_date);

-- ===== TRIGGER: auto-update updated_at =====
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_companies_updated_at BEFORE UPDATE ON companies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_employees_updated_at BEFORE UPDATE ON employees
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON projects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_job_cost_codes_updated_at BEFORE UPDATE ON job_cost_codes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_time_entries_updated_at BEFORE UPDATE ON time_entries
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_estimates_updated_at BEFORE UPDATE ON estimates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_hr_documents_updated_at BEFORE UPDATE ON hr_documents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();