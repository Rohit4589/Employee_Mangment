import { getWorkingDaysElapsedInMonth, getWorkingDaysInMonth, toIsoDate } from '../../utils/date.js';
import { getAdminAttendanceLogs, getMyAttendance, getMyTodayAttendance } from '../attendance/attendance.service.js';
import { getMyCurrentMonthSalary } from '../payroll/payroll.service.js';
import {
  getAdminHeadcountSummary,
  getAttendanceTrendLast7Days,
  getDepartmentBreakdown,
  getTodayAttendanceBreakdown,
} from './dashboard.repository.js';

export async function getAdminDashboard() {
  const today = toIsoDate(new Date());

  const [headcount, todayCounts, departments, trend, recentLogs] = await Promise.all([
    getAdminHeadcountSummary(),
    getTodayAttendanceBreakdown(today),
    getDepartmentBreakdown(),
    getAttendanceTrendLast7Days(today),
    getAdminAttendanceLogs({ startDate: today, endDate: today, page: 1, limit: 10 }),
  ]);

  const checkedInToday =
    todayCounts.present_count + todayCounts.late_count + todayCounts.half_day_count;
  const notPunchedInToday = Math.max(
    0,
    headcount.active_employees - checkedInToday - todayCounts.on_leave_count,
  );

  return {
    todayDate: today,
    summary: {
      totalEmployees: headcount.total_employees,
      activeEmployees: headcount.active_employees,
      onLeaveEmployees: headcount.on_leave_employees,
      presentToday: todayCounts.present_count,
      lateToday: todayCounts.late_count,
      halfDayToday: todayCounts.half_day_count,
      notPunchedInToday,
      estimatedMonthlyPayrollTotal: Number(headcount.estimated_monthly_payroll),
    },
    departmentBreakdown: departments.map((d) => ({
      department: d.department,
      employeeCount: d.employee_count,
      monthlyGrossTotal: Number(d.monthly_gross_total),
    })),
    attendanceTrend7Days: trend.map((t) => ({
      workDate: t.work_date,
      presentCount: t.present_count,
      lateCount: t.late_count,
      halfDayCount: t.half_day_count,
    })),
    todayLogs: recentLogs.items,
  };
}

export async function getEmployeeDashboard(employeeId: string | null) {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const [todayLog, monthlyAttendance, currentSalary] = await Promise.all([
    getMyTodayAttendance(employeeId),
    getMyAttendance(employeeId, { month, year }),
    getMyCurrentMonthSalary(employeeId),
  ]);

  return {
    today: todayLog,
    currentMonthAttendance: {
      ...monthlyAttendance.summary,
      workingDays: getWorkingDaysInMonth(year, month),
      workingDaysElapsed: getWorkingDaysElapsedInMonth(year, month, now),
    },
    currentMonthSalary: currentSalary,
    recentLogs: monthlyAttendance.logs.slice(0, 7),
  };
}
