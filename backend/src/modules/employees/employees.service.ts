import { withTransaction } from '../../db/pool.js';
import { AppError } from '../../middlewares/error.middleware.js';
import { recordAuditLog } from '../../utils/audit.js';
import { hashPassword } from '../../utils/password.js';
import {
  createUserAndEmployee,
  EmployeeRow,
  findEmployeeById,
  listEmployees,
  resetEmployeeUserPassword,
  updateEmployeeRecord,
} from './employees.repository.js';
import {
  CreateEmployeeInput,
  ListEmployeesQuery,
  UpdateEmployeeInput,
} from './employees.schema.js';

export function formatEmployee(row: EmployeeRow) {
  const baseSalary = Number(row.base_salary);
  const hraAllowance = Number(row.hra_allowance);
  const otherAllowance = Number(row.other_allowance);
  const pfDeduction = Number(row.pf_deduction);
  const taxDeduction = Number(row.tax_deduction);
  const grossSalary = baseSalary + hraAllowance + otherAllowance;
  const totalDeductions = pfDeduction + taxDeduction;

  return {
    id: row.id,
    userId: row.user_id,
    email: row.email,
    role: row.role,
    isActive: row.is_active,
    employeeCode: row.employee_code,
    fullName: row.full_name,
    department: row.department,
    designation: row.designation,
    phone: row.phone,
    joiningDate: row.joining_date,
    baseSalary,
    hraAllowance,
    otherAllowance,
    pfDeduction,
    taxDeduction,
    grossSalary,
    totalDeductions,
    estimatedNetSalary: Math.max(0, grossSalary - totalDeductions),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getEmployees(filters: ListEmployeesQuery) {
  const { rows, total } = await listEmployees(filters);
  return {
    items: rows.map(formatEmployee),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    },
  };
}

export async function getEmployeeById(id: string) {
  const employee = await findEmployeeById(id);
  if (!employee) {
    throw new AppError('Employee not found', 404, 'EMPLOYEE_NOT_FOUND');
  }
  return formatEmployee(employee);
}

export async function createEmployee(input: CreateEmployeeInput, actorUserId: string) {
  const passwordHash = await hashPassword(input.password);

  return withTransaction(async (client) => {
    const created = await createUserAndEmployee(client, {
      email: input.email,
      passwordHash,
      role: input.role,
      employeeCode: input.employeeCode,
      fullName: input.fullName,
      department: input.department,
      designation: input.designation,
      phone: input.phone,
      joiningDate: input.joiningDate,
      baseSalary: input.baseSalary,
      hraAllowance: input.hraAllowance,
      otherAllowance: input.otherAllowance,
      pfDeduction: input.pfDeduction,
      taxDeduction: input.taxDeduction,
    });

    await recordAuditLog(
      {
        actorUserId,
        action: 'EMPLOYEE_CREATED',
        entityType: 'employee',
        entityId: created.id,
        metadata: { employeeCode: created.employee_code, email: created.email },
      },
      client,
    );

    return formatEmployee(created);
  });
}

export async function updateEmployee(
  id: string,
  input: UpdateEmployeeInput,
  actorUserId: string,
) {
  const { password, ...profileFields } = input;
  const newPasswordHash = password ? await hashPassword(password) : null;

  return withTransaction(async (client) => {
    const existing = await findEmployeeById(id, client);
    if (!existing) {
      throw new AppError('Employee not found', 404, 'EMPLOYEE_NOT_FOUND');
    }

    const updated = await updateEmployeeRecord(client, id, profileFields);
    if (newPasswordHash) {
      await resetEmployeeUserPassword(client, existing.user_id, newPasswordHash);
    }

    await recordAuditLog(
      {
        actorUserId,
        action: 'EMPLOYEE_UPDATED',
        entityType: 'employee',
        entityId: id,
        metadata: {
          ...profileFields,
          ...(newPasswordHash ? { passwordReset: true } : {}),
        },
      },
      client,
    );

    return formatEmployee(updated!);
  });
}

export async function updateEmployeeStatus(
  id: string,
  status: 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE',
  actorUserId: string,
) {
  return updateEmployee(id, { status }, actorUserId);
}
