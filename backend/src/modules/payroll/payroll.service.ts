import { withTransaction } from '../../db/pool.js';
import { AppError } from '../../middlewares/error.middleware.js';
import { recordAuditLog } from '../../utils/audit.js';
import {
  getMonthRange,
  getWorkingDaysElapsedInMonth,
  getWorkingDaysInMonth,
} from '../../utils/date.js';
import { findAllActiveEmployees, findEmployeeById } from '../employees/employees.repository.js';
import {
  findPayrollByEmployeePeriod,
  findPayrollById,
  getMonthlyAttendanceCounts,
  listEmployeePayrollHistory,
  listPayrollRecords,
  PayrollRecordRow,
  PayrollStatus,
  updatePayrollRecordStatus,
  upsertPayrollRecord,
} from './payroll.repository.js';
import { GeneratePayrollInput, PayrollListQuery } from './payroll.schema.js';

export interface SalaryCalculationInput {
  baseSalary: number;
  hraAllowance: number;
  otherAllowance: number;
  pfDeduction: number;
  taxDeduction: number;
  workingDays: number;
  workingDaysElapsed: number;
  presentDays: number;
  halfDays: number;
  leaveDays: number;
  explicitAbsentDays: number;
}

export interface SalaryCalculationResult {
  workingDays: number;
  workingDaysElapsed: number;
  presentDays: number;
  halfDays: number;
  leaveDays: number;
  absentDaysFinal: number;
  paidEffectiveDays: number;
  baseSalary: number;
  hraAllowance: number;
  otherAllowance: number;
  allowances: number;
  grossSalary: number;
  pfDeduction: number;
  taxDeduction: number;
  fixedDeductions: number;
  perDayRate: number;
  attendanceDeductionFinal: number;
  attendanceDeductionLive: number;
  finalNetSalary: number;
  earnedGrossToDate: number;
  earnedNetToDate: number;
  projectedMonthNet: number;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateMonthlySalary(input: SalaryCalculationInput): SalaryCalculationResult {
  const workingDays = Math.max(1, input.workingDays);
  const allowances = round2(input.hraAllowance + input.otherAllowance);
  const grossSalary = round2(input.baseSalary + allowances);
  const fixedDeductions = round2(input.pfDeduction + input.taxDeduction);
  const perDayRate = round2(grossSalary / workingDays);

  const paidEffectiveDays = round2(input.presentDays + input.leaveDays + input.halfDays * 0.5);

  // Final month-end payroll deduction treats unlogged working days as absent
  const absentDaysFinal = Math.max(
    0,
    workingDays - (input.presentDays + input.halfDays + input.leaveDays),
  );
  const attendanceDeductionFinal = round2(
    (absentDaysFinal + input.halfDays * 0.5) * perDayRate,
  );
  const finalNetSalary = round2(
    Math.max(0, grossSalary - fixedDeductions - attendanceDeductionFinal),
  );

  // Live mid-month calculation only deducts explicit absences/half-days and shows earned-to-date
  const attendanceDeductionLive = round2(
    (input.explicitAbsentDays + input.halfDays * 0.5) * perDayRate,
  );
  const projectedMonthNet = round2(
    Math.max(0, grossSalary - fixedDeductions - attendanceDeductionLive),
  );

  const earnedGrossToDate = round2(Math.min(grossSalary, paidEffectiveDays * perDayRate));
  const proRatedFixedDeductions = round2(
    (Math.min(workingDays, input.workingDaysElapsed) / workingDays) * fixedDeductions,
  );
  const earnedNetToDate = round2(Math.max(0, earnedGrossToDate - proRatedFixedDeductions));

  return {
    workingDays,
    workingDaysElapsed: input.workingDaysElapsed,
    presentDays: input.presentDays,
    halfDays: input.halfDays,
    leaveDays: input.leaveDays,
    absentDaysFinal,
    paidEffectiveDays,
    baseSalary: round2(input.baseSalary),
    hraAllowance: round2(input.hraAllowance),
    otherAllowance: round2(input.otherAllowance),
    allowances,
    grossSalary,
    pfDeduction: round2(input.pfDeduction),
    taxDeduction: round2(input.taxDeduction),
    fixedDeductions,
    perDayRate,
    attendanceDeductionFinal,
    attendanceDeductionLive,
    finalNetSalary,
    earnedGrossToDate,
    earnedNetToDate,
    projectedMonthNet,
  };
}

export function formatPayrollRecord(row: PayrollRecordRow) {
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeCode: row.employee_code,
    fullName: row.full_name,
    department: row.department,
    designation: row.designation,
    month: row.month,
    year: row.year,
    workingDays: Number(row.working_days),
    presentDays: Number(row.present_days),
    halfDays: Number(row.half_days),
    absentDays: Number(row.absent_days),
    baseSalary: Number(row.base_salary),
    allowances: Number(row.allowances),
    grossSalary: Number(row.gross_salary),
    deductions: Number(row.deductions),
    attendanceDeduction: Number(row.attendance_deduction),
    netSalary: Number(row.net_salary),
    status: row.status,
    paidAt: row.paid_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function generateMonthlyPayroll(
  input: GeneratePayrollInput,
  actorUserId: string,
) {
  const { month, year } = input;
  const workingDays = getWorkingDaysInMonth(year, month);
  const { startDate, endDate } = getMonthRange(year, month);

  return withTransaction(async (client) => {
    const employees = await findAllActiveEmployees(client);
    const records = [];

    for (const emp of employees) {
      const existing = await findPayrollByEmployeePeriod(emp.id, month, year, client);
      if (existing && existing.status === 'PAID') {
        records.push(formatPayrollRecord(existing));
        continue;
      }

      const counts = await getMonthlyAttendanceCounts(emp.id, startDate, endDate, client);
      const calc = calculateMonthlySalary({
        baseSalary: Number(emp.base_salary),
        hraAllowance: Number(emp.hra_allowance),
        otherAllowance: Number(emp.other_allowance),
        pfDeduction: Number(emp.pf_deduction),
        taxDeduction: Number(emp.tax_deduction),
        workingDays,
        workingDaysElapsed: workingDays,
        presentDays: counts.present_days,
        halfDays: counts.half_days,
        leaveDays: counts.leave_days,
        explicitAbsentDays: counts.absent_days,
      });

      const saved = await upsertPayrollRecord(client, {
        employeeId: emp.id,
        month,
        year,
        workingDays: calc.workingDays,
        presentDays: calc.presentDays + calc.leaveDays,
        halfDays: calc.halfDays,
        absentDays: calc.absentDaysFinal,
        baseSalary: calc.baseSalary,
        allowances: calc.allowances,
        grossSalary: calc.grossSalary,
        deductions: calc.fixedDeductions,
        attendanceDeduction: calc.attendanceDeductionFinal,
        netSalary: calc.finalNetSalary,
        generatedBy: actorUserId,
      });

      records.push(formatPayrollRecord(saved));
    }

    await recordAuditLog(
      {
        actorUserId,
        action: 'PAYROLL_GENERATED',
        entityType: 'payroll',
        metadata: { month, year, employeeCount: records.length },
      },
      client,
    );

    return records;
  });
}

export async function listPayrolls(filters: PayrollListQuery) {
  const { rows, total } = await listPayrollRecords(filters);
  return {
    items: rows.map(formatPayrollRecord),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    },
  };
}

export async function updatePayrollStatus(
  id: string,
  status: PayrollStatus,
  actorUserId: string,
) {
  return withTransaction(async (client) => {
    const existing = await findPayrollById(id, client);
    if (!existing) {
      throw new AppError('Payroll record not found', 404, 'PAYROLL_NOT_FOUND');
    }

    const updated = await updatePayrollRecordStatus(client, id, status);
    await recordAuditLog(
      {
        actorUserId,
        action: 'PAYROLL_STATUS_UPDATED',
        entityType: 'payroll_record',
        entityId: id,
        metadata: { previousStatus: existing.status, newStatus: status },
      },
      client,
    );

    return formatPayrollRecord(updated);
  });
}

export async function getMyCurrentMonthSalary(employeeId: string | null) {
  if (!employeeId) {
    throw new AppError('Employee profile is not linked to this account', 400, 'EMPLOYEE_NOT_LINKED');
  }

  const emp = await findEmployeeById(employeeId);
  if (!emp) {
    throw new AppError('Employee not found', 404, 'EMPLOYEE_NOT_FOUND');
  }

  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const workingDays = getWorkingDaysInMonth(year, month);
  const workingDaysElapsed = getWorkingDaysElapsedInMonth(year, month, now);
  const { startDate, endDate } = getMonthRange(year, month);

  const counts = await getMonthlyAttendanceCounts(employeeId, startDate, endDate);
  const existingRecord = await findPayrollByEmployeePeriod(employeeId, month, year);

  const calculation = calculateMonthlySalary({
    baseSalary: Number(emp.base_salary),
    hraAllowance: Number(emp.hra_allowance),
    otherAllowance: Number(emp.other_allowance),
    pfDeduction: Number(emp.pf_deduction),
    taxDeduction: Number(emp.tax_deduction),
    workingDays,
    workingDaysElapsed,
    presentDays: counts.present_days,
    halfDays: counts.half_days,
    leaveDays: counts.leave_days,
    explicitAbsentDays: counts.absent_days,
  });

  return {
    month,
    year,
    employee: {
      id: emp.id,
      employeeCode: emp.employee_code,
      fullName: emp.full_name,
      department: emp.department,
      designation: emp.designation,
    },
    attendance: {
      presentDays: counts.present_days,
      halfDays: counts.half_days,
      leaveDays: counts.leave_days,
      explicitAbsentDays: counts.absent_days,
      totalMinutes: counts.total_minutes,
    },
    breakdown: calculation,
    finalizedRecord: existingRecord ? formatPayrollRecord(existingRecord) : null,
  };
}

export async function getMyPayrollHistory(employeeId: string | null) {
  if (!employeeId) {
    throw new AppError('Employee profile is not linked to this account', 400, 'EMPLOYEE_NOT_LINKED');
  }
  const rows = await listEmployeePayrollHistory(employeeId);
  return rows.map(formatPayrollRecord);
}
