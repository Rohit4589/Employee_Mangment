import { env } from '../../config/env.js';
import { withTransaction } from '../../db/pool.js';
import { AppError } from '../../middlewares/error.middleware.js';
import { recordAuditLog } from '../../utils/audit.js';
import {
  computeWorkMinutes,
  determinePunchInStatus,
  getMonthRange,
  toIsoDate,
} from '../../utils/date.js';
import { findEmployeeById } from '../employees/employees.repository.js';
import {
  AttendanceLogRow,
  AttendanceStatus,
  createPunchInLog,
  findAttendanceByEmployeeAndDate,
  listAdminAttendance,
  listEmployeeAttendanceInRange,
  updatePunchOutLog,
  upsertAttendanceByAdmin,
} from './attendance.repository.js';
import {
  AdminAttendanceQuery,
  AdminUpsertAttendanceInput,
  MyAttendanceQuery,
} from './attendance.schema.js';

export function formatAttendanceLog(row: AttendanceLogRow) {
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeCode: row.employee_code,
    fullName: row.full_name,
    department: row.department,
    designation: row.designation,
    workDate: row.work_date,
    punchInAt: row.punch_in_at,
    punchOutAt: row.punch_out_at,
    workMinutes: row.work_minutes,
    status: row.status,
    notes: row.notes,
    adjustedBy: row.adjusted_by,
  };
}

export function resolvePunchOutStatus(
  currentStatus: AttendanceStatus,
  workMinutes: number,
): AttendanceStatus {
  if (workMinutes < 240 && currentStatus !== 'ON_LEAVE') {
    return 'HALF_DAY';
  }
  return currentStatus;
}

export async function getMyTodayAttendance(employeeId: string | null) {
  if (!employeeId) {
    throw new AppError('Employee profile is not linked to this account', 400, 'EMPLOYEE_NOT_LINKED');
  }
  const today = toIsoDate(new Date());
  const log = await findAttendanceByEmployeeAndDate(employeeId, today);
  return log ? formatAttendanceLog(log) : null;
}

export async function punchIn(employeeId: string | null, notes?: string) {
  if (!employeeId) {
    throw new AppError('Employee profile is not linked to this account', 400, 'EMPLOYEE_NOT_LINKED');
  }

  const now = new Date();
  const workDate = toIsoDate(now);

  return withTransaction(async (client) => {
    const existing = await findAttendanceByEmployeeAndDate(employeeId, workDate, client);
    if (existing?.punch_in_at) {
      throw new AppError('You have already punched in for today', 409, 'ALREADY_PUNCHED_IN');
    }

    const status = determinePunchInStatus(now, env.WORK_START_HOUR, env.WORK_START_MINUTE);
    const created = await createPunchInLog(client, {
      employeeId,
      workDate,
      punchInAt: now,
      status,
      notes,
    });
    return formatAttendanceLog(created);
  });
}

export async function punchOut(employeeId: string | null, notes?: string) {
  if (!employeeId) {
    throw new AppError('Employee profile is not linked to this account', 400, 'EMPLOYEE_NOT_LINKED');
  }

  const now = new Date();
  const workDate = toIsoDate(now);

  return withTransaction(async (client) => {
    const existing = await findAttendanceByEmployeeAndDate(employeeId, workDate, client);
    if (!existing || !existing.punch_in_at) {
      throw new AppError('Cannot punch out before punching in today', 400, 'NOT_PUNCHED_IN');
    }
    if (existing.punch_out_at) {
      throw new AppError('You have already punched out for today', 409, 'ALREADY_PUNCHED_OUT');
    }

    const workMinutes = computeWorkMinutes(new Date(existing.punch_in_at), now);
    const nextStatus = resolvePunchOutStatus(existing.status, workMinutes);

    const updated = await updatePunchOutLog(client, {
      id: existing.id,
      punchOutAt: now,
      workMinutes,
      status: nextStatus,
      notes,
    });
    return formatAttendanceLog(updated);
  });
}

export async function getMyAttendance(employeeId: string | null, queryParams: MyAttendanceQuery) {
  if (!employeeId) {
    throw new AppError('Employee profile is not linked to this account', 400, 'EMPLOYEE_NOT_LINKED');
  }

  const now = new Date();
  const month = queryParams.month ?? now.getMonth() + 1;
  const year = queryParams.year ?? now.getFullYear();
  const { startDate, endDate } = getMonthRange(year, month);

  const rows = await listEmployeeAttendanceInRange(employeeId, startDate, endDate);
  const logs = rows.map(formatAttendanceLog);

  const summary = logs.reduce(
    (acc, item) => {
      if (item.status === 'PRESENT') acc.presentDays += 1;
      if (item.status === 'LATE') acc.lateDays += 1;
      if (item.status === 'HALF_DAY') acc.halfDays += 1;
      if (item.status === 'ABSENT') acc.absentDays += 1;
      if (item.status === 'ON_LEAVE') acc.leaveDays += 1;
      acc.totalMinutes += item.workMinutes;
      return acc;
    },
    {
      month,
      year,
      presentDays: 0,
      lateDays: 0,
      halfDays: 0,
      absentDays: 0,
      leaveDays: 0,
      totalMinutes: 0,
    },
  );

  return { logs, summary };
}

export async function getAdminAttendanceLogs(filters: AdminAttendanceQuery) {
  const { rows, total } = await listAdminAttendance(filters);
  return {
    items: rows.map(formatAttendanceLog),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    },
  };
}

export async function adminUpsertAttendance(
  input: AdminUpsertAttendanceInput,
  actorUserId: string,
) {
  const punchInDate = input.punchInAt ? new Date(input.punchInAt) : null;
  const punchOutDate = input.punchOutAt ? new Date(input.punchOutAt) : null;

  if (punchInDate && punchOutDate && punchOutDate < punchInDate) {
    throw new AppError('Punch-out time cannot be earlier than punch-in time', 400, 'INVALID_PUNCH_RANGE');
  }

  const workMinutes =
    punchInDate && punchOutDate ? computeWorkMinutes(punchInDate, punchOutDate) : 0;

  return withTransaction(async (client) => {
    const emp = await findEmployeeById(input.employeeId, client);
    if (!emp) {
      throw new AppError('Employee not found', 404, 'EMPLOYEE_NOT_FOUND');
    }

    const saved = await upsertAttendanceByAdmin(client, {
      employeeId: input.employeeId,
      workDate: input.workDate,
      punchInAt: punchInDate ? punchInDate.toISOString() : null,
      punchOutAt: punchOutDate ? punchOutDate.toISOString() : null,
      workMinutes,
      status: input.status,
      notes: input.notes ?? null,
      adjustedBy: actorUserId,
    });

    await recordAuditLog(
      {
        actorUserId,
        action: 'ATTENDANCE_UPSERTED',
        entityType: 'attendance_log',
        entityId: saved.id,
        metadata: {
          employeeId: input.employeeId,
          workDate: input.workDate,
          status: input.status,
        },
      },
      client,
    );

    return formatAttendanceLog(saved);
  });
}
