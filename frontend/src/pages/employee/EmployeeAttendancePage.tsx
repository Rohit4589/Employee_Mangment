import { useEffect, useState } from 'react';
import { apiRequest, ApiError } from '../../lib/api';
import { formatDate, formatDuration, formatMonthYear, formatTime } from '../../lib/format';
import { AttendanceLog } from '../../types';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';

interface MyAttendanceResponse {
  logs: AttendanceLog[];
  summary: {
    month: number;
    year: number;
    presentDays: number;
    lateDays: number;
    halfDays: number;
    absentDays: number;
    leaveDays: number;
    totalMinutes: number;
  };
}

export function EmployeeAttendancePage() {
  const { showToast } = useToast();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [data, setData] = useState<MyAttendanceResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest<MyAttendanceResponse>(`/attendance/me?month=${month}&year=${year}`)
      .then((res) => setData(res.data))
      .catch((err) =>
        showToast(err instanceof ApiError ? err.message : 'Failed to load attendance', 'error'),
      )
      .finally(() => setLoading(false));
  }, [month, year, showToast]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Attendance History</h1>
          <p className="text-sm text-slate-500 mt-1">
            Monthly punch-in/punch-out records and shift hours for {formatMonthYear(month, year)}.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium"
          >
            {Array.from({ length: 12 }, (_, idx) => (
              <option key={idx + 1} value={idx + 1}>
                {new Date(2026, idx, 1).toLocaleDateString('en-US', { month: 'long' })}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium"
          >
            {[now.getFullYear() - 1, now.getFullYear()].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {data && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-2xl bg-white p-4 border border-slate-200/80">
            <p className="text-xs text-slate-500">Present</p>
            <p className="mt-1 text-xl font-bold text-emerald-600">{data.summary.presentDays}</p>
          </div>
          <div className="rounded-2xl bg-white p-4 border border-slate-200/80">
            <p className="text-xs text-slate-500">Late</p>
            <p className="mt-1 text-xl font-bold text-amber-600">{data.summary.lateDays}</p>
          </div>
          <div className="rounded-2xl bg-white p-4 border border-slate-200/80">
            <p className="text-xs text-slate-500">Half Day</p>
            <p className="mt-1 text-xl font-bold text-orange-600">{data.summary.halfDays}</p>
          </div>
          <div className="rounded-2xl bg-white p-4 border border-slate-200/80">
            <p className="text-xs text-slate-500">Absent / Leave</p>
            <p className="mt-1 text-xl font-bold text-slate-800">
              {data.summary.absentDays} / {data.summary.leaveDays}
            </p>
          </div>
          <div className="rounded-2xl bg-white p-4 border border-slate-200/80 col-span-2 sm:col-span-1">
            <p className="text-xs text-slate-500">Total Worked</p>
            <p className="mt-1 text-xl font-bold text-indigo-600">
              {formatDuration(data.summary.totalMinutes)}
            </p>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Date</th>
                <th className="px-6 py-3.5">Punch In</th>
                <th className="px-6 py-3.5">Punch Out</th>
                <th className="px-6 py-3.5">Worked Hours</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                    Loading logs...
                  </td>
                </tr>
              ) : !data || data.logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                    No attendance logs recorded for {formatMonthYear(month, year)}.
                  </td>
                </tr>
              ) : (
                data.logs.map((log) => (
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
                    <td className="px-6 py-3.5 text-xs text-slate-500">{log.notes || '—'}</td>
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
