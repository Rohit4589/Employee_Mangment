-- Migration 001: Initial core schema for Employee Management, Attendance & Payroll System

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Users table (Authentication & RBAC identity)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN', 'EMPLOYEE')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Employees profile & compensation structure
CREATE TABLE IF NOT EXISTS employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  employee_code VARCHAR(32) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  department VARCHAR(80) NOT NULL,
  designation VARCHAR(80) NOT NULL,
  phone VARCHAR(30),
  joining_date DATE NOT NULL DEFAULT CURRENT_DATE,
  base_salary NUMERIC(12, 2) NOT NULL CHECK (base_salary >= 0),
  hra_allowance NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (hra_allowance >= 0),
  other_allowance NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (other_allowance >= 0),
  pf_deduction NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (pf_deduction >= 0),
  tax_deduction NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (tax_deduction >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'ON_LEAVE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Daily attendance punch logs
CREATE TABLE IF NOT EXISTS attendance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  work_date DATE NOT NULL,
  punch_in_at TIMESTAMPTZ,
  punch_out_at TIMESTAMPTZ,
  work_minutes INTEGER NOT NULL DEFAULT 0 CHECK (work_minutes >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'PRESENT' CHECK (
    status IN ('PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'ON_LEAVE')
  ),
  notes TEXT,
  adjusted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_attendance_employee_date UNIQUE (employee_id, work_date),
  CONSTRAINT chk_punch_order CHECK (punch_out_at IS NULL OR punch_in_at IS NULL OR punch_out_at >= punch_in_at)
);

-- Monthly payroll ledger
CREATE TABLE IF NOT EXISTS payroll_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  month SMALLINT NOT NULL CHECK (month BETWEEN 1 AND 12),
  year SMALLINT NOT NULL CHECK (year >= 2000),
  working_days NUMERIC(5, 2) NOT NULL CHECK (working_days > 0),
  present_days NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (present_days >= 0),
  half_days NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (half_days >= 0),
  absent_days NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (absent_days >= 0),
  base_salary NUMERIC(12, 2) NOT NULL CHECK (base_salary >= 0),
  allowances NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (allowances >= 0),
  gross_salary NUMERIC(12, 2) NOT NULL CHECK (gross_salary >= 0),
  deductions NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (deductions >= 0),
  attendance_deduction NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (attendance_deduction >= 0),
  net_salary NUMERIC(12, 2) NOT NULL CHECK (net_salary >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'PROCESSED' CHECK (status IN ('DRAFT', 'PROCESSED', 'PAID')),
  generated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_payroll_employee_period UNIQUE (employee_id, month, year)
);

-- Rotating refresh tokens
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
