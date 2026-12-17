import { PoolClient } from 'pg';
import { query } from '../../db/pool.js';
import { UserRole } from '../../utils/jwt.js';

export interface EmployeeRow {
  id: string;
  user_id: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  employee_code: string;
  full_name: string;
  department: string;
  designation: string;
  phone: string | null;
  joining_date: string;
  base_salary: string;
  hra_allowance: string;
  other_allowance: string;
  pf_deduction: string;
  tax_deduction: string;
  status: 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE';
  created_at: string;
  updated_at: string;
}

const EMPLOYEE_SELECT = `
  SELECT
    e.id,
    e.user_id,
    u.email,
    u.role,
    u.is_active,
    e.employee_code,
    e.full_name,
    e.department,
    e.designation,
    e.phone,
    e.joining_date::text AS joining_date,
    e.base_salary::text AS base_salary,
    e.hra_allowance::text AS hra_allowance,
    e.other_allowance::text AS other_allowance,
    e.pf_deduction::text AS pf_deduction,
    e.tax_deduction::text AS tax_deduction,
    e.status,
    e.created_at,
    e.updated_at
  FROM employees e
  JOIN users u ON u.id = e.user_id
`;

export async function listEmployees(filters: {
  search?: string;
  department?: string;
  status?: string;
  page: number;
  limit: number;
}): Promise<{ rows: EmployeeRow[]; total: number }> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    conditions.push(
      `(e.full_name ILIKE $${idx} OR e.employee_code ILIKE $${idx} OR u.email ILIKE $${idx} OR e.designation ILIKE $${idx})`,
    );
  }
  if (filters.department) {
    params.push(filters.department);
    conditions.push(`e.department = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    conditions.push(`e.status = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query<{ total: string }>(
    `SELECT COUNT(*)::text AS total FROM employees e JOIN users u ON u.id = e.user_id ${whereClause}`,
    params,
  );
  const total = Number(countRes.rows[0]?.total ?? 0);

  const offset = (filters.page - 1) * filters.limit;
  params.push(filters.limit, offset);

  const rowsRes = await query<EmployeeRow>(
    `${EMPLOYEE_SELECT} ${whereClause} ORDER BY e.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );

  return { rows: rowsRes.rows, total };
}

export async function findEmployeeById(id: string, client?: PoolClient): Promise<EmployeeRow | null> {
  const sql = `${EMPLOYEE_SELECT} WHERE e.id = $1`;
  const res = client
    ? await client.query<EmployeeRow>(sql, [id])
    : await query<EmployeeRow>(sql, [id]);
  return res.rows[0] ?? null;
}

export async function findAllActiveEmployees(client?: PoolClient): Promise<EmployeeRow[]> {
  const sql = `${EMPLOYEE_SELECT} WHERE e.status = 'ACTIVE' AND u.is_active = TRUE ORDER BY e.employee_code ASC`;
  const res = client ? await client.query<EmployeeRow>(sql) : await query<EmployeeRow>(sql);
  return res.rows;
}

export async function createUserAndEmployee(
  client: PoolClient,
  data: {
    email: string;
    passwordHash: string;
    role: UserRole;
    employeeCode: string;
    fullName: string;
    department: string;
    designation: string;
    phone?: string | null;
    joiningDate: string;
    baseSalary: number;
    hraAllowance: number;
    otherAllowance: number;
    pfDeduction: number;
    taxDeduction: number;
  },
): Promise<EmployeeRow> {
  const userRes = await client.query<{ id: string }>(
    `INSERT INTO users (email, password_hash, role, is_active)
     VALUES ($1, $2, $3, TRUE)
     RETURNING id`,
    [data.email, data.passwordHash, data.role],
  );
  const userId = userRes.rows[0].id;

  const empRes = await client.query<{ id: string }>(
    `INSERT INTO employees (
      user_id, employee_code, full_name, department, designation, phone, joining_date,
      base_salary, hra_allowance, other_allowance, pf_deduction, tax_deduction, status
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'ACTIVE')
    RETURNING id`,
    [
      userId,
      data.employeeCode,
      data.fullName,
      data.department,
      data.designation,
      data.phone ?? null,
      data.joiningDate,
      data.baseSalary,
      data.hraAllowance,
      data.otherAllowance,
      data.pfDeduction,
      data.taxDeduction,
    ],
  );

  const created = await findEmployeeById(empRes.rows[0].id, client);
  return created!;
}

export async function updateEmployeeRecord(
  client: PoolClient,
  id: string,
  fields: Partial<{
    fullName: string;
    department: string;
    designation: string;
    phone: string | null;
    joiningDate: string;
    baseSalary: number;
    hraAllowance: number;
    otherAllowance: number;
    pfDeduction: number;
    taxDeduction: number;
    status: 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE';
  }>,
): Promise<EmployeeRow | null> {
  const columnMap: Record<string, string> = {
    fullName: 'full_name',
    department: 'department',
    designation: 'designation',
    phone: 'phone',
    joiningDate: 'joining_date',
    baseSalary: 'base_salary',
    hraAllowance: 'hra_allowance',
    otherAllowance: 'other_allowance',
    pfDeduction: 'pf_deduction',
    taxDeduction: 'tax_deduction',
    status: 'status',
  };

  const updates: string[] = [];
  const values: unknown[] = [];

  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && columnMap[key]) {
      values.push(value);
      updates.push(`${columnMap[key]} = $${values.length}`);
    }
  }

  if (updates.length > 0) {
    values.push(id);
    await client.query(`UPDATE employees SET ${updates.join(', ')} WHERE id = $${values.length}`, values);
  }

  if (fields.status !== undefined) {
    await client.query(
      `UPDATE users SET is_active = $1 WHERE id = (SELECT user_id FROM employees WHERE id = $2)`,
      [fields.status !== 'INACTIVE', id],
    );
  }

  return findEmployeeById(id, client);
}

export async function resetEmployeeUserPassword(
  client: PoolClient,
  userId: string,
  passwordHash: string,
): Promise<void> {
  await client.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [passwordHash, userId]);
  await client.query(
    `UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId],
  );
}
