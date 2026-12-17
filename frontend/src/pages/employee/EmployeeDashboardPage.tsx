import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck2,
  Clock,
  LogIn,
  LogOut,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import {
  formatCurrency,
  formatDate,
  formatDuration,
  formatMonthYear,
  formatTime,
} from '../../lib/format';
import { EmployeeDashboardData } from '../../types';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../context/AuthContext';

function formatElapsedSeconds(startIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(startIso).getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function EmployeeDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<EmployeeDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [punching, setPunching] = useState(false);
  const [note, setNote] = useState('');
  const [now, setNow] = useState(() => new Date());

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiRequest<EmployeeDashboardData>('/dashboard/employee');
      setData(res.data);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handlePunchIn = async () => {
    setPunching(true);
    try {
      await apiRequest('/attendance/punch-in', {
        method: 'POST',
        body: JSON.stringify({ notes: note.trim() || undefined }),
      });
      setNote('');
      showToast('Punched in! Have a productive shift.');
      await loadDashboard();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Punch in failed', 'error');
    } finally {
      setPunching(false);
    }
  };

  const handlePunchOut = async () => {
    setPunching(true);
    try {
      await apiRequest('/attendance/punch-out', {
        method: 'POST',
        body: JSON.stringify({ notes: note.trim() || undefined }),
      });
      setNote('');
      showToast('Punched out! Shift duration recorded.');
      await loadDashboard();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Punch out failed', 'error');
    } finally {
      setPunching(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Loading your workspace...
      </div>
    );
  }

  const todayLog = data.today;
  const isPunchedIn = Boolean(todayLog?.punchInAt);
  const isPunchedOut = Boolean(todayLog?.punchOutAt);
  const salary = data.currentMonthSalary.breakdown;
  const att = data.currentMonthAttendance;
  const progressPct = Math.min(
    100,
    Math.round((salary.paidEffectiveDays / Math.max(1, salary.workingDays)) * 100),
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Welcome back, {user?.employee?.fullName || user?.email}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {user?.employee?.designation} · {user?.employee?.department}
        </p>
      </div>

      {/* Hero Row: Punch Card + Current Month Salary Card */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Punch In / Out Card */}
        <div className="lg:col-span-7 rounded-2xl bg-slate-950 text-white p-6 sm:p-8 shadow-lg relative overflow-hidden">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-indigo-500/20 blur-3xl" />
          <div className="relative z-10 flex flex-col justify-between h-full gap-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                  Daily Time Clock
                </p>
                <p className="mt-1 text-3xl sm:text-4xl font-bold font-mono tracking-tight">
                  {now.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Shift starts at 09:30 AM · 8h standard shift
                </p>
              </div>

              <div>
                {isPunchedOut ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                    Shift Completed
                  </span>
                ) : isPunchedIn ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-200 ring-1 ring-indigo-400/30">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    On Shift · {formatElapsedSeconds(todayLog!.punchInAt!, now.getTime())}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-300">
                    Not Punched In
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-900/80 border border-slate-800 p-4">
              <div>
                <p className="text-[11px] text-slate-400 uppercase">Punch In</p>
                <p className="mt-1 text-base font-semibold font-mono">
                  {formatTime(todayLog?.punchInAt ?? null)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400 uppercase">Punch Out</p>
                <p className="mt-1 text-base font-semibold font-mono">
                  {formatTime(todayLog?.punchOutAt ?? null)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400 uppercase">Status</p>
                <div className="mt-1">
                  {todayLog ? <StatusBadge status={todayLog.status} /> : <span className="text-sm text-slate-500">—</span>}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              {!isPunchedOut && (
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Optional shift note (e.g., Working on sprint tasks)"
                  className="flex-1 rounded-xl bg-slate-900 border border-slate-800 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              )}

              {!isPunchedIn ? (
                <button
                  type="button"
                  onClick={handlePunchIn}
                  disabled={punching}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <LogIn className="h-4 w-4" />
                  {punching ? 'Recording...' : 'Punch In Now'}
                </button>
              ) : !isPunchedOut ? (
                <button
                  type="button"
                  onClick={handlePunchOut}
                  disabled={punching}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500 px-6 py-3 text-sm font-bold text-white hover:bg-rose-400 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  {punching ? 'Recording...' : 'Punch Out'}
                </button>
              ) : (
                <div className="w-full rounded-xl bg-slate-900/90 border border-slate-800 px-4 py-3 text-sm text-slate-300 flex items-center justify-between">
                  <span>Today&apos;s shift is logged ({formatDuration(todayLog?.workMinutes ?? 0)}).</span>
                  <Link to="/employee/attendance" className="text-indigo-400 font-semibold hover:underline">
                    View history →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Current Month Salary Card */}
        <div className="lg:col-span-5 rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                  Current Month Salary
                </p>
                <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                  {formatMonthYear(att.month, att.year)}
                </h2>
              </div>
              <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
                <Wallet className="h-5 w-5" />
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4">
              <div>
                <p className="text-xs text-slate-500">Earned So Far (Net)</p>
                <p className="mt-1 text-2xl font-bold text-emerald-600">
                  {formatCurrency(salary.earnedNetToDate)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Projected Month Net</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {formatCurrency(salary.projectedMonthNet)}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Monthly Gross Package</span>
                <span className="font-semibold text-slate-900">{formatCurrency(salary.grossSalary)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Fixed Deductions (PF + Tax)</span>
                <span className="font-semibold text-rose-600">-{formatCurrency(salary.fixedDeductions)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Per-Day Rate ({salary.workingDays} working days)</span>
                <span className="font-semibold text-slate-900">{formatCurrency(salary.perDayRate)}/day</span>
              </div>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-600 mb-1.5">
              <span>Paid Days Progress</span>
              <span>
                {salary.paidEffectiveDays} / {salary.workingDays} days ({progressPct}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <Link
              to="/employee/salary"
              className="mt-4 inline-flex items-center text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View full salary breakdown & payslips →
            </Link>
          </div>
        </div>
      </div>

      {/* Monthly Attendance Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="On-Time Days"
          value={att.presentDays}
          subtitle={`Out of ${att.workingDaysElapsed} elapsed days`}
          icon={<CalendarCheck2 className="h-5 w-5" />}
          accent="emerald"
        />
        <StatCard
          title="Late Check-Ins"
          value={att.lateDays}
          subtitle="After 09:30 AM"
          icon={<Clock className="h-5 w-5" />}
          accent="amber"
        />
        <StatCard
          title="Half Days / Leave"
          value={`${att.halfDays} / ${att.leaveDays}`}
          subtitle={`${att.absentDays} absent days`}
          icon={<TrendingUp className="h-5 w-5" />}
          accent="indigo"
        />
        <StatCard
          title="Total Hours Logged"
          value={formatDuration(att.totalMinutes)}
          subtitle={formatMonthYear(att.month, att.year)}
          icon={<Clock className="h-5 w-5" />}
          accent="slate"
        />
      </div>

      {/* Recent Attendance Logs */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">Recent Attendance Logs</h2>
          <Link to="/employee/attendance" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
            Full monthly log →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Punch In</th>
                <th className="px-6 py-3">Punch Out</th>
                <th className="px-6 py-3">Duration</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                    No attendance logs recorded for this month yet.
                  </td>
                </tr>
              ) : (
                data.recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-medium text-slate-900">
                      {formatDate(log.workDate)}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-700">
                      {formatTime(log.punchInAt)}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-700">
                      {formatTime(log.punchOutAt)}
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">{formatDuration(log.workMinutes)}</td>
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
