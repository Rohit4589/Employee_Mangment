import { PoolClient } from 'pg';
import { query } from '../../db/pool.js';

export type PayrollStatus = 'DRAFT' | 'PROCESSED' | 'PAID';

export interface PayrollRecordRow {
  id: string;
  employee_id: string;
  employee_code: string;
  full_name: string;
  department: string;
  designation: string;
  month: number;
  year: number;
  working_days: string;
  present_days: string;
  half_days: string;
  absent_days: string;
  base_salary: string;
  allowances: string;
  gross_salary: string;
  deductions: string;
  attendance_deduction: string;
  net_salary: string;
  status: PayrollStatus;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MonthlyAttendanceCounts {
  present_days: number;
  half_days: number;
  leave_days: number;
  absent_days: number;
  total_minutes: number;
}

const PAYROLL_SELECT = `
  SELECT
    p.id,
    p.employee_id,
    e.employee_code,
    e.full_name,
    e.department,
    e.designation,
    p.month,
    p.year,
    p.working_days::text AS working_days,
    p.present_days::text AS present_days,
    p.half_days::text AS half_days,
    p.absent_days::text AS absent_days,
    p.base_salary::text AS base_salary,
    p.allowances::text AS allowances,
    p.gross_salary::text AS gross_salary,
    p.deductions::text AS deductions,
    p.attendance_deduction::text AS attendance_deduction,
    p.net_salary::text AS net_salary,
    p.status,
    p.paid_at,
    p.created_at,
    p.updated_at
  FROM payroll_records p
  JOIN employees e ON e.id = p.employee_id
`;

export async function getMonthlyAttendanceCounts(
  employeeId: string,
  startDate: string,
  endDate: string,
  client?: PoolClient,
): Promise<MonthlyAttendanceCounts> {
  const sql = `
    SELECT
      COUNT(*) FILTER (WHERE status IN ('PRESENT', 'LATE'))::int AS present_days,
      COUNT(*) FILTER (WHERE status = 'HALF_DAY')::int AS half_days,
      COUNT(*) FILTER (WHERE status = 'ON_LEAVE')::int AS leave_days,
      COUNT(*) FILTER (WHERE status = 'ABSENT')::int AS absent_days,
      COALESCE(SUM(work_minutes), 0)::int AS total_minutes
    FROM attendance_logs
    WHERE employee_id = $1
      AND work_date BETWEEN $2::date AND $3::date
  `;
  const res = client
    ? await client.query<MonthlyAttendanceCounts>(sql, [employeeId, startDate, endDate])
    : await query<MonthlyAttendanceCounts>(sql, [employeeId, startDate, endDate]);
  return (
    res.rows[0] ?? {
      present_days: 0,
      half_days: 0,
      leave_days: 0,
      absent_days: 0,
      total_minutes: 0,
    }
  );
}

export async function findPayrollByEmployeePeriod(
  employeeId: string,
  month: number,
  year: number,
  client?: PoolClient,
): Promise<PayrollRecordRow | null> {
  const sql = `${PAYROLL_SELECT} WHERE p.employee_id = $1 AND p.month = $2 AND p.year = $3`;
  const res = client
    ? await client.query<PayrollRecordRow>(sql, [employeeId, month, year])
    : await query<PayrollRecordRow>(sql, [employeeId, month, year]);
  return res.rows[0] ?? null;
}

export async function upsertPayrollRecord(
  client: PoolClient,
  data: {
    employeeId: string;
    month: number;
    year: number;
    workingDays: number;
    presentDays: number;
    halfDays: number;
    absentDays: number;
    baseSalary: number;
    allowances: number;
    grossSalary: number;
    deductions: number;
    attendanceDeduction: number;
    netSalary: number;
    generatedBy: string;
  },
): Promise<PayrollRecordRow> {
  const res = await client.query<{ id: string }>(
    `INSERT INTO payroll_records (
       employee_id, month, year, working_days, present_days, half_days, absent_days,
       base_salary, allowances, gross_salary, deductions, attendance_deduction, net_salary,
       status, generated_by
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'PROCESSED', $14)
     ON CONFLICT (employee_id, month, year) DO UPDATE SET
       working_days = EXCLUDED.working_days,
       present_days = EXCLUDED.present_days,
       half_days = EXCLUDED.half_days,
       absent_days = EXCLUDED.absent_days,
       base_salary = EXCLUDED.base_salary,
       allowances = EXCLUDED.allowances,
       gross_salary = EXCLUDED.gross_salary,
       deductions = EXCLUDED.deductions,
       attendance_deduction = EXCLUDED.attendance_deduction,
       net_salary = EXCLUDED.net_salary,
       generated_by = EXCLUDED.generated_by,
       status = CASE WHEN payroll_records.status = 'PAID' THEN 'PAID' ELSE 'PROCESSED' END
     RETURNING id`,
    [
      data.employeeId,
      data.month,
      data.year,
      data.workingDays,
      data.presentDays,
      data.halfDays,
      data.absentDays,
      data.baseSalary,
      data.allowances,
      data.grossSalary,
      data.deductions,
      data.attendanceDeduction,
      data.netSalary,
      data.generatedBy,
    ],
  );

  const full = await client.query<PayrollRecordRow>(`${PAYROLL_SELECT} WHERE p.id = $1`, [
    res.rows[0].id,
  ]);
  return full.rows[0];
}

export async function listPayrollRecords(filters: {
  month?: number;
  year?: number;
  status?: PayrollStatus;
  employeeId?: string;
  page: number;
  limit: number;
}): Promise<{ rows: PayrollRecordRow[]; total: number }> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.month) {
    params.push(filters.month);
    conditions.push(`p.month = $${params.length}`);
  }
  if (filters.year) {
    params.push(filters.year);
    conditions.push(`p.year = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    conditions.push(`p.status = $${params.length}`);
  }
  if (filters.employeeId) {
    params.push(filters.employeeId);
    conditions.push(`p.employee_id = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query<{ total: string }>(
    `SELECT COUNT(*)::text AS total FROM payroll_records p ${whereClause}`,
    params,
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const offset = (filters.page - 1) * filters.limit;
  params.push(filters.limit, offset);

  const rowsRes = await query<PayrollRecordRow>(
    `${PAYROLL_SELECT} ${whereClause} ORDER BY p.year DESC, p.month DESC, e.employee_code ASC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );

  return { rows: rowsRes.rows, total };
}

export async function findPayrollById(id: string, client?: PoolClient): Promise<PayrollRecordRow | null> {
  const sql = `${PAYROLL_SELECT} WHERE p.id = $1`;
  const res = client
    ? await client.query<PayrollRecordRow>(sql, [id])
    : await query<PayrollRecordRow>(sql, [id]);
  return res.rows[0] ?? null;
}

export async function updatePayrollRecordStatus(
  client: PoolClient,
  id: string,
  status: PayrollStatus,
): Promise<PayrollRecordRow> {
  await client.query(
    `UPDATE payroll_records
     SET status = $1::varchar(20),
         paid_at = CASE WHEN $1::varchar(20) = 'PAID' THEN COALESCE(paid_at, NOW()) ELSE NULL END
     WHERE id = $2`,
    [status, id],
  );
  const updated = await findPayrollById(id, client);
  return updated!;
}

export async function listEmployeePayrollHistory(employeeId: string): Promise<PayrollRecordRow[]> {
  const res = await query<PayrollRecordRow>(
    `${PAYROLL_SELECT} WHERE p.employee_id = $1 ORDER BY p.year DESC, p.month DESC`,
    [employeeId],
  );
  return res.rows;
}
