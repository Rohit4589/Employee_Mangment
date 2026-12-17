import { PoolClient } from 'pg';
import { query } from '../../db/pool.js';

export type AttendanceStatus = 'PRESENT' | 'LATE' | 'HALF_DAY' | 'ABSENT' | 'ON_LEAVE';

export interface AttendanceLogRow {
  id: string;
  employee_id: string;
  employee_code: string;
  full_name: string;
  department: string;
  designation: string;
  work_date: string;
  punch_in_at: string | null;
  punch_out_at: string | null;
  work_minutes: number;
  status: AttendanceStatus;
  notes: string | null;
  adjusted_by: string | null;
  created_at: string;
  updated_at: string;
}

const ATTENDANCE_SELECT = `
  SELECT
    a.id,
    a.employee_id,
    e.employee_code,
    e.full_name,
    e.department,
    e.designation,
    a.work_date::text AS work_date,
    a.punch_in_at,
    a.punch_out_at,
    a.work_minutes,
    a.status,
    a.notes,
    a.adjusted_by,
    a.created_at,
    a.updated_at
  FROM attendance_logs a
  JOIN employees e ON e.id = a.employee_id
`;

export async function findAttendanceByEmployeeAndDate(
  employeeId: string,
  workDate: string,
  client?: PoolClient,
): Promise<AttendanceLogRow | null> {
  const sql = `${ATTENDANCE_SELECT} WHERE a.employee_id = $1 AND a.work_date = $2::date`;
  const res = client
    ? await client.query<AttendanceLogRow>(sql, [employeeId, workDate])
    : await query<AttendanceLogRow>(sql, [employeeId, workDate]);
  return res.rows[0] ?? null;
}

export async function createPunchInLog(
  client: PoolClient,
  data: {
    employeeId: string;
    workDate: string;
    punchInAt: Date;
    status: AttendanceStatus;
    notes?: string | null;
  },
): Promise<AttendanceLogRow> {
  const insertRes = await client.query<{ id: string }>(
    `INSERT INTO attendance_logs (employee_id, work_date, punch_in_at, status, notes)
     VALUES ($1, $2::date, $3, $4, $5)
     RETURNING id`,
    [data.employeeId, data.workDate, data.punchInAt.toISOString(), data.status, data.notes ?? null],
  );
  const full = await client.query<AttendanceLogRow>(`${ATTENDANCE_SELECT} WHERE a.id = $1`, [
    insertRes.rows[0].id,
  ]);
  return full.rows[0];
}

export async function updatePunchOutLog(
  client: PoolClient,
  data: {
    id: string;
    punchOutAt: Date;
    workMinutes: number;
    status: AttendanceStatus;
    notes?: string | null;
  },
): Promise<AttendanceLogRow> {
  await client.query(
    `UPDATE attendance_logs
     SET punch_out_at = $1,
         work_minutes = $2,
         status = $3,
         notes = COALESCE($4, notes)
     WHERE id = $5`,
    [data.punchOutAt.toISOString(), data.workMinutes, data.status, data.notes ?? null, data.id],
  );
  const full = await client.query<AttendanceLogRow>(`${ATTENDANCE_SELECT} WHERE a.id = $1`, [data.id]);
  return full.rows[0];
}

export async function listEmployeeAttendanceInRange(
  employeeId: string,
  startDate: string,
  endDate: string,
): Promise<AttendanceLogRow[]> {
  const res = await query<AttendanceLogRow>(
    `${ATTENDANCE_SELECT}
     WHERE a.employee_id = $1
       AND a.work_date BETWEEN $2::date AND $3::date
     ORDER BY a.work_date DESC`,
    [employeeId, startDate, endDate],
  );
  return res.rows;
}

export async function listAdminAttendance(filters: {
  search?: string;
  employeeId?: string;
  department?: string;
  status?: AttendanceStatus;
  startDate?: string;
  endDate?: string;
  page: number;
  limit: number;
}): Promise<{ rows: AttendanceLogRow[]; total: number }> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    conditions.push(`(e.full_name ILIKE $${idx} OR e.employee_code ILIKE $${idx})`);
  }
  if (filters.employeeId) {
    params.push(filters.employeeId);
    conditions.push(`a.employee_id = $${params.length}`);
  }
  if (filters.department) {
    params.push(filters.department);
    conditions.push(`e.department = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    conditions.push(`a.status = $${params.length}`);
  }
  if (filters.startDate) {
    params.push(filters.startDate);
    conditions.push(`a.work_date >= $${params.length}::date`);
  }
  if (filters.endDate) {
    params.push(filters.endDate);
    conditions.push(`a.work_date <= $${params.length}::date`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query<{ total: string }>(
    `SELECT COUNT(*)::text AS total FROM attendance_logs a JOIN employees e ON e.id = a.employee_id ${whereClause}`,
    params,
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const offset = (filters.page - 1) * filters.limit;
  params.push(filters.limit, offset);

  const rowsRes = await query<AttendanceLogRow>(
    `${ATTENDANCE_SELECT} ${whereClause} ORDER BY a.work_date DESC, a.punch_in_at DESC NULLS LAST LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );

  return { rows: rowsRes.rows, total };
}

export async function upsertAttendanceByAdmin(
  client: PoolClient,
  data: {
    employeeId: string;
    workDate: string;
    punchInAt: string | null;
    punchOutAt: string | null;
    workMinutes: number;
    status: AttendanceStatus;
    notes: string | null;
    adjustedBy: string;
  },
): Promise<AttendanceLogRow> {
  const res = await client.query<{ id: string }>(
    `INSERT INTO attendance_logs (
       employee_id, work_date, punch_in_at, punch_out_at, work_minutes, status, notes, adjusted_by
     )
     VALUES ($1, $2::date, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (employee_id, work_date) DO UPDATE SET
       punch_in_at = EXCLUDED.punch_in_at,
       punch_out_at = EXCLUDED.punch_out_at,
       work_minutes = EXCLUDED.work_minutes,
       status = EXCLUDED.status,
       notes = EXCLUDED.notes,
       adjusted_by = EXCLUDED.adjusted_by
     RETURNING id`,
    [
      data.employeeId,
      data.workDate,
      data.punchInAt,
      data.punchOutAt,
      data.workMinutes,
      data.status,
      data.notes,
      data.adjustedBy,
    ],
  );

  const full = await client.query<AttendanceLogRow>(`${ATTENDANCE_SELECT} WHERE a.id = $1`, [
    res.rows[0].id,
  ]);
  return full.rows[0];
}
