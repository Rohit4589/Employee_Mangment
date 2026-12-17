import { query } from '../../db/pool.js';

export interface AdminHeadcountRow {
  total_employees: number;
  active_employees: number;
  on_leave_employees: number;
  estimated_monthly_payroll: string;
}

export interface TodayAttendanceBreakdownRow {
  present_count: number;
  late_count: number;
  half_day_count: number;
  on_leave_count: number;
}

export interface DepartmentBreakdownRow {
  department: string;
  employee_count: number;
  monthly_gross_total: string;
}

export interface TrendRow {
  work_date: string;
  present_count: number;
  late_count: number;
  half_day_count: number;
}

export async function getAdminHeadcountSummary(): Promise<AdminHeadcountRow> {
  const res = await query<AdminHeadcountRow>(`
    SELECT
      COUNT(*) FILTER (WHERE u.role = 'EMPLOYEE')::int AS total_employees,
      COUNT(*) FILTER (WHERE u.role = 'EMPLOYEE' AND e.status = 'ACTIVE')::int AS active_employees,
      COUNT(*) FILTER (WHERE u.role = 'EMPLOYEE' AND e.status = 'ON_LEAVE')::int AS on_leave_employees,
      COALESCE(SUM(
        CASE WHEN u.role = 'EMPLOYEE' AND e.status = 'ACTIVE'
          THEN GREATEST(0, (e.base_salary + e.hra_allowance + e.other_allowance) - (e.pf_deduction + e.tax_deduction))
          ELSE 0
        END
      ), 0)::text AS estimated_monthly_payroll
    FROM employees e
    JOIN users u ON u.id = e.user_id
  `);
  return res.rows[0];
}

export async function getTodayAttendanceBreakdown(
  todayDate: string,
): Promise<TodayAttendanceBreakdownRow> {
  const res = await query<TodayAttendanceBreakdownRow>(
    `
    SELECT
      COUNT(*) FILTER (WHERE a.status = 'PRESENT')::int AS present_count,
      COUNT(*) FILTER (WHERE a.status = 'LATE')::int AS late_count,
      COUNT(*) FILTER (WHERE a.status = 'HALF_DAY')::int AS half_day_count,
      COUNT(*) FILTER (WHERE a.status = 'ON_LEAVE')::int AS on_leave_count
    FROM attendance_logs a
    JOIN employees e ON e.id = a.employee_id
    JOIN users u ON u.id = e.user_id
    WHERE a.work_date = $1::date
      AND u.role = 'EMPLOYEE'
  `,
    [todayDate],
  );
  return res.rows[0];
}

export async function getDepartmentBreakdown(): Promise<DepartmentBreakdownRow[]> {
  const res = await query<DepartmentBreakdownRow>(`
    SELECT
      e.department,
      COUNT(*)::int AS employee_count,
      COALESCE(SUM(e.base_salary + e.hra_allowance + e.other_allowance), 0)::text AS monthly_gross_total
    FROM employees e
    JOIN users u ON u.id = e.user_id
    WHERE u.role = 'EMPLOYEE' AND e.status != 'INACTIVE'
    GROUP BY e.department
    ORDER BY employee_count DESC, e.department ASC
  `);
  return res.rows;
}

export async function getAttendanceTrendLast7Days(todayDate: string): Promise<TrendRow[]> {
  const res = await query<TrendRow>(
    `
    WITH days AS (
      SELECT generate_series($1::date - INTERVAL '6 days', $1::date, INTERVAL '1 day')::date AS d
    )
    SELECT
      days.d::text AS work_date,
      COUNT(a.id) FILTER (WHERE a.status = 'PRESENT')::int AS present_count,
      COUNT(a.id) FILTER (WHERE a.status = 'LATE')::int AS late_count,
      COUNT(a.id) FILTER (WHERE a.status = 'HALF_DAY')::int AS half_day_count
    FROM days
    LEFT JOIN attendance_logs a ON a.work_date = days.d
    LEFT JOIN employees e ON e.id = a.employee_id
    LEFT JOIN users u ON u.id = e.user_id AND u.role = 'EMPLOYEE'
    GROUP BY days.d
    ORDER BY days.d ASC
  `,
    [todayDate],
  );
  return res.rows;
}
