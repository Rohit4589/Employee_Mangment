import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Users,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatCurrency, formatDate, formatDuration, formatTime } from '../../lib/format';
import { AdminDashboardData } from '../../types';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';

export function AdminDashboardPage() {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<AdminDashboardData>('/dashboard/admin')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.message || 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading admin dashboard...</div>;
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-sm text-rose-800">
        {error || 'Dashboard unavailable'}
      </div>
    );
  }

  const maxTrendCount = Math.max(
    1,
    ...data.attendanceTrend7Days.map((d) => d.presentCount + d.lateCount + d.halfDayCount),
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Admin Overview</h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time workforce attendance, department distribution, and payroll run-rate.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/admin/attendance"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Attendance Logs
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/admin/payroll"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Run Payroll
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Active Workforce"
          value={data.summary.activeEmployees}
          subtitle={`${data.summary.totalEmployees} total · ${data.summary.onLeaveEmployees} on leave`}
          icon={<Users className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          title="Present Today"
          value={data.summary.presentToday}
          subtitle={`${data.summary.notPunchedInToday} not punched in yet`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          title="Late / Half-Day Today"
          value={data.summary.lateToday + data.summary.halfDayToday}
          subtitle={`${data.summary.lateToday} late · ${data.summary.halfDayToday} half day`}
          icon={<AlertTriangle className="h-5 w-5" />}
          accent="amber"
        />
        <StatCard
          title="Est. Monthly Payroll"
          value={formatCurrency(data.summary.estimatedMonthlyPayrollTotal)}
          subtitle="Active net compensation run-rate"
          icon={<Wallet className="h-5 w-5" />}
          accent="slate"
        />
      </div>

      {/* Trend & Departments */}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3 rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">7-Day Attendance Trend</h2>
              <p className="text-xs text-slate-500 mt-0.5">Daily check-in breakdown</p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> On Time
              </span>
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Late
              </span>
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full bg-orange-400" /> Half Day
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-48 pt-4">
            {data.attendanceTrend7Days.map((day) => {
              const total = day.presentCount + day.lateCount + day.halfDayCount;
              const presentPct = (day.presentCount / maxTrendCount) * 100;
              const latePct = (day.lateCount / maxTrendCount) * 100;
              const halfPct = (day.halfDayCount / maxTrendCount) * 100;
              const label = new Date(`${day.workDate}T00:00:00`).toLocaleDateString('en-US', {
                weekday: 'short',
              });

              return (
                <div key={day.workDate} className="flex flex-col items-center h-full justify-end gap-2">
                  <span className="text-[11px] font-semibold text-slate-500">{total}</span>
                  <div className="w-full max-w-10 flex-1 bg-slate-100 rounded-lg overflow-hidden flex flex-col justify-end">
                    {halfPct > 0 && (
                      <div className="bg-orange-400 w-full" style={{ height: `${halfPct}%` }} />
                    )}
                    {latePct > 0 && (
                      <div className="bg-amber-400 w-full" style={{ height: `${latePct}%` }} />
                    )}
                    {presentPct > 0 && (
                      <div className="bg-emerald-500 w-full" style={{ height: `${presentPct}%` }} />
                    )}
                  </div>
                  <span className="text-xs font-medium text-slate-600">{label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-2 rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">Department Headcount</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Monthly gross salary allocation</p>
          <div className="space-y-3">
            {data.departmentBreakdown.map((dept) => (
              <div
                key={dept.department}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{dept.department}</p>
                  <p className="text-xs text-slate-500">
                    {dept.employeeCount} {dept.employeeCount === 1 ? 'employee' : 'employees'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-900">
                    {formatCurrency(dept.monthlyGrossTotal)}
                  </p>
                  <p className="text-[11px] text-slate-500">gross / mo</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Today's Live Punch Feed */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Today&apos;s Attendance Feed ({formatDate(data.todayDate)})
            </h2>
          </div>
          <Link to="/admin/attendance" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
            View all logs →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3">Employee</th>
                <th className="px-6 py-3">Department</th>
                <th className="px-6 py-3">Punch In</th>
                <th className="px-6 py-3">Punch Out</th>
                <th className="px-6 py-3">Duration</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.todayLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    No punch-ins recorded yet for today.
                  </td>
                </tr>
              ) : (
                data.todayLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-slate-900">{log.fullName}</p>
                      <p className="text-xs text-slate-500">{log.employeeCode}</p>
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{log.department}</td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-700">
                      {formatTime(log.punchInAt)}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-700">
                      {formatTime(log.punchOutAt)}
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">
                      {formatDuration(log.workMinutes)}
                    </td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={log.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
