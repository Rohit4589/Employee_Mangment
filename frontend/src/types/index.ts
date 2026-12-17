export type UserRole = 'ADMIN' | 'EMPLOYEE';
export type EmployeeStatus = 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE';
export type AttendanceStatus = 'PRESENT' | 'LATE' | 'HALF_DAY' | 'ABSENT' | 'ON_LEAVE';
export type PayrollStatus = 'DRAFT' | 'PROCESSED' | 'PAID';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    department: string;
    designation: string;
    status: EmployeeStatus;
  } | null;
}

export interface ApiMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Employee {
  id: string;
  userId: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  employeeCode: string;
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
  grossSalary: number;
  totalDeductions: number;
  estimatedNetSalary: number;
  status: EmployeeStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceLog {
  id: string;
  employeeId: string;
  employeeCode: string;
  fullName: string;
  department: string;
  designation: string;
  workDate: string;
  punchInAt: string | null;
  punchOutAt: string | null;
  workMinutes: number;
  status: AttendanceStatus;
  notes: string | null;
  adjustedBy: string | null;
}

export interface SalaryBreakdown {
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

export interface PayrollRecord {
  id: string;
  employeeId: string;
  employeeCode: string;
  fullName: string;
  department: string;
  designation: string;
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
  status: PayrollStatus;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CurrentSalaryResponse {
  month: number;
  year: number;
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    department: string;
    designation: string;
  };
  attendance: {
    presentDays: number;
    halfDays: number;
    leaveDays: number;
    explicitAbsentDays: number;
    totalMinutes: number;
  };
  breakdown: SalaryBreakdown;
  finalizedRecord: PayrollRecord | null;
}

export interface AdminDashboardData {
  todayDate: string;
  summary: {
    totalEmployees: number;
    activeEmployees: number;
    onLeaveEmployees: number;
    presentToday: number;
    lateToday: number;
    halfDayToday: number;
    notPunchedInToday: number;
    estimatedMonthlyPayrollTotal: number;
  };
  departmentBreakdown: Array<{
    department: string;
    employeeCount: number;
    monthlyGrossTotal: number;
  }>;
  attendanceTrend7Days: Array<{
    workDate: string;
    presentCount: number;
    lateCount: number;
    halfDayCount: number;
  }>;
  todayLogs: AttendanceLog[];
}

export interface EmployeeDashboardData {
  today: AttendanceLog | null;
  currentMonthAttendance: {
    month: number;
    year: number;
    workingDays: number;
    workingDaysElapsed: number;
    presentDays: number;
    lateDays: number;
    halfDays: number;
    absentDays: number;
    leaveDays: number;
    totalMinutes: number;
  };
  currentMonthSalary: CurrentSalaryResponse;
  recentLogs: AttendanceLog[];
}
