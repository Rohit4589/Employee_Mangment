import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, withTransaction } from './pool.js';
import { runMigrations } from './migrate.js';
import { hashPassword } from '../utils/password.js';
import { toIsoDate, getWorkingDaysInMonth } from '../utils/date.js';

const __filename = fileURLToPath(import.meta.url);

interface SeedEmployeeInput {
  email: string;
  employeeCode: string;
  fullName: string;
  department: string;
  designation: string;
  phone: string;
  joiningDate: string;
  baseSalary: number;
  hraAllowance: number;
  otherAllowance: number;
  pfDeduction: number;
  taxDeduction: number;
}

const DEMO_EMPLOYEES: SeedEmployeeInput[] = [
  {
    email: 'aarav.sharma@company.com',
    employeeCode: 'EMP-001',
    fullName: 'Aarav Sharma',
    department: 'Engineering',
    designation: 'Senior Full-Stack Engineer',
    phone: '+91-9876543210',
    joiningDate: '2024-02-15',
    baseSalary: 85000,
    hraAllowance: 18000,
    otherAllowance: 7000,
    pfDeduction: 3600,
    taxDeduction: 6400,
  },
  {
    email: 'priya.nair@company.com',
    employeeCode: 'EMP-002',
    fullName: 'Priya Nair',
    department: 'Product',
    designation: 'Product Manager',
    phone: '+91-9876543211',
    joiningDate: '2023-08-01',
    baseSalary: 92000,
    hraAllowance: 20000,
    otherAllowance: 8000,
    pfDeduction: 3800,
    taxDeduction: 7800,
  },
  {
    email: 'rohan.verma@company.com',
    employeeCode: 'EMP-003',
    fullName: 'Rohan Verma',
    department: 'Design',
    designation: 'Lead UI/UX Designer',
    phone: '+91-9876543212',
    joiningDate: '2024-06-10',
    baseSalary: 72000,
    hraAllowance: 15000,
    otherAllowance: 5000,
    pfDeduction: 3200,
    taxDeduction: 4800,
  },
  {
    email: 'meera.iyer@company.com',
    employeeCode: 'EMP-004',
    fullName: 'Meera Iyer',
    department: 'Engineering',
    designation: 'Backend Engineer',
    phone: '+91-9876543213',
    joiningDate: '2025-01-20',
    baseSalary: 68000,
    hraAllowance: 14000,
    otherAllowance: 4500,
    pfDeduction: 3000,
    taxDeduction: 4000,
  },
  {
    email: 'kabir.singh@company.com',
    employeeCode: 'EMP-005',
    fullName: 'Kabir Singh',
    department: 'Operations',
    designation: 'HR & Operations Specialist',
    phone: '+91-9876543214',
    joiningDate: '2024-11-05',
    baseSalary: 56000,
    hraAllowance: 12000,
    otherAllowance: 4000,
    pfDeduction: 2400,
    taxDeduction: 2600,
  },
];

export async function seedDatabase(): Promise<void> {
  await runMigrations();

  const adminPasswordHash = await hashPassword('Admin@123');
  const employeePasswordHash = await hashPassword('Employee@123');

  await withTransaction(async (client) => {
    // 1. Upsert Admin user
    const adminRes = await client.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, role, is_active)
       VALUES ($1, $2, 'ADMIN', TRUE)
       ON CONFLICT (email) DO UPDATE SET role = 'ADMIN', is_active = TRUE
       RETURNING id`,
      ['admin@company.com', adminPasswordHash],
    );
    const adminUserId = adminRes.rows[0].id;

    await client.query(
      `INSERT INTO employees (
        user_id, employee_code, full_name, department, designation, phone,
        joining_date, base_salary, hra_allowance, other_allowance, pf_deduction, tax_deduction, status
      )
      VALUES ($1, 'ADM-001', 'System Administrator', 'Management', 'HR & Operations Director', '+91-9000000001',
        '2022-01-01', 125000, 25000, 10000, 5000, 12000, 'ACTIVE')
      ON CONFLICT (user_id) DO NOTHING`,
      [adminUserId],
    );

    // 2. Seed employees & recent 10-day attendance logs (skipping weekends and today for primary demo employee)
    const today = new Date();
    const employeeIds: Array<{ id: string; input: SeedEmployeeInput }> = [];

    for (const emp of DEMO_EMPLOYEES) {
      const userRes = await client.query<{ id: string }>(
        `INSERT INTO users (email, password_hash, role, is_active)
         VALUES ($1, $2, 'EMPLOYEE', TRUE)
         ON CONFLICT (email) DO UPDATE SET is_active = TRUE
         RETURNING id`,
        [emp.email, employeePasswordHash],
      );
      const userId = userRes.rows[0].id;

      const empRes = await client.query<{ id: string }>(
        `INSERT INTO employees (
          user_id, employee_code, full_name, department, designation, phone, joining_date,
          base_salary, hra_allowance, other_allowance, pf_deduction, tax_deduction, status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'ACTIVE')
        ON CONFLICT (user_id) DO UPDATE SET full_name = EXCLUDED.full_name
        RETURNING id`,
        [
          userId,
          emp.employeeCode,
          emp.fullName,
          emp.department,
          emp.designation,
          emp.phone,
          emp.joiningDate,
          emp.baseSalary,
          emp.hraAllowance,
          emp.otherAllowance,
          emp.pfDeduction,
          emp.taxDeduction,
        ],
      );

      employeeIds.push({ id: empRes.rows[0].id, input: emp });
    }

    // Seed attendance for past 14 calendar days (excluding today so employee can test Punch In live)
    for (let offset = 1; offset <= 14; offset += 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const dow = d.getDay();
      if (dow === 0 || dow === 6) continue;
      const workDate = toIsoDate(d);

      for (let idx = 0; idx < employeeIds.length; idx += 1) {
        const { id: employeeId } = employeeIds[idx];
        const isLate = (offset + idx) % 5 === 0;
        const isHalfDay = (offset + idx) % 11 === 0;

        const punchIn = new Date(d);
        punchIn.setHours(isLate ? 9 : 9, isLate ? 48 : 12, 0, 0);
        const punchOut = new Date(d);
        punchOut.setHours(isHalfDay ? 13 : 18, isHalfDay ? 30 : 15, 0, 0);
        const workMinutes = Math.round((punchOut.getTime() - punchIn.getTime()) / 60_000);
        const status = isHalfDay ? 'HALF_DAY' : isLate ? 'LATE' : 'PRESENT';

        await client.query(
          `INSERT INTO attendance_logs (employee_id, work_date, punch_in_at, punch_out_at, work_minutes, status)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (employee_id, work_date) DO NOTHING`,
          [employeeId, workDate, punchIn.toISOString(), punchOut.toISOString(), workMinutes, status],
        );
      }
    }

    // Seed previous month's PAID payroll for historical payslip viewing
    const prevDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const prevMonth = prevDate.getMonth() + 1;
    const prevYear = prevDate.getFullYear();
    const prevWorkingDays = getWorkingDaysInMonth(prevYear, prevMonth);

    for (const { id: employeeId, input } of employeeIds) {
      const allowances = input.hraAllowance + input.otherAllowance;
      const gross = input.baseSalary + allowances;
      const deductions = input.pfDeduction + input.taxDeduction;
      const net = Math.max(0, gross - deductions);

      await client.query(
        `INSERT INTO payroll_records (
          employee_id, month, year, working_days, present_days, half_days, absent_days,
          base_salary, allowances, gross_salary, deductions, attendance_deduction, net_salary,
          status, generated_by, paid_at
        )
        VALUES ($1, $2, $3, $4, $4, 0, 0, $5, $6, $7, $8, 0, $9, 'PAID', $10, NOW())
        ON CONFLICT (employee_id, month, year) DO NOTHING`,
        [
          employeeId,
          prevMonth,
          prevYear,
          prevWorkingDays,
          input.baseSalary,
          allowances,
          gross,
          deductions,
          net,
          adminUserId,
        ],
      );
    }
  });

  console.log('Seed completed successfully.');
  console.log('Demo Admin:    admin@company.com / Admin@123');
  console.log('Demo Employee: aarav.sharma@company.com / Employee@123');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  seedDatabase()
    .then(async () => {
      await pool.end();
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await pool.end();
      process.exit(1);
    });
}
