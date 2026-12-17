import React, { useCallback, useEffect, useState } from 'react';
import { CalendarPlus, Search } from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import { formatDate, formatDuration, formatTime } from '../../lib/format';
import { ApiMeta, AttendanceLog, AttendanceStatus, Employee } from '../../types';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';

export function AdminAttendancePage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [meta, setMeta] = useState<ApiMeta>({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    employeeId: '',
    workDate: new Date().toISOString().slice(0, 10),
    punchInTime: '09:15',
    punchOutTime: '18:00',
    status: 'PRESENT' as AttendanceStatus,
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const loadLogs = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '25' });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const res = await apiRequest<AttendanceLog[], ApiMeta>(`/attendance?${params.toString()}`);
      setLogs(res.data);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load logs', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, startDate, endDate, showToast]);

  useEffect(() => {
    loadLogs(1);
  }, [loadLogs]);

  useEffect(() => {
    apiRequest<Employee[]>('/employees?limit=100')
      .then((res) => setEmployees(res.data))
      .catch(() => {});
  }, []);

  const openModal = (log?: AttendanceLog) => {
    if (log) {
      const inTime = log.punchInAt ? new Date(log.punchInAt).toTimeString().slice(0, 5) : '';
      const outTime = log.punchOutAt ? new Date(log.punchOutAt).toTimeString().slice(0, 5) : '';
      setAdjustForm({
        employeeId: log.employeeId,
        workDate: log.workDate.slice(0, 10),
        punchInTime: inTime,
        punchOutTime: outTime,
        status: log.status,
        notes: log.notes || '',
      });
    } else {
      setAdjustForm({
        employeeId: employees[0]?.id || '',
        workDate: new Date().toISOString().slice(0, 10),
        punchInTime: '09:15',
        punchOutTime: '18:00',
        status: 'PRESENT',
        notes: '',
      });
    }
    setModalOpen(true);
  };

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const punchInAt =
        adjustForm.punchInTime && adjustForm.status !== 'ABSENT' && adjustForm.status !== 'ON_LEAVE'
          ? new Date(`${adjustForm.workDate}T${adjustForm.punchInTime}:00`).toISOString()
          : null;
      const punchOutAt =
        adjustForm.punchOutTime && punchInAt
          ? new Date(`${adjustForm.workDate}T${adjustForm.punchOutTime}:00`).toISOString()
          : null;

      await apiRequest('/attendance/admin/upsert', {
        method: 'PUT',
        body: JSON.stringify({
          employeeId: adjustForm.employeeId,
          workDate: adjustForm.workDate,
          punchInAt,
          punchOutAt,
          status: adjustForm.status,
          notes: adjustForm.notes || null,
        }),
      });

      showToast('Attendance log saved');
      setModalOpen(false);
      loadLogs(meta.page);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to save attendance', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Employee Attendance Logs</h1>
          <p className="text-sm text-slate-500 mt-1">
            Audit daily punch-in/punch-out timestamps, worked hours, and regularize exceptions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openModal()}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
        >
          <CalendarPlus className="h-4 w-4" />
          Log / Adjust Attendance
        </button>
      </div>

      {/* Filters */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee or code..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="PRESENT">Present</option>
          <option value="LATE">Late</option>
          <option value="HALF_DAY">Half Day</option>
          <option value="ON_LEAVE">On Leave</option>
          <option value="ABSENT">Absent</option>
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm"
          title="Start Date"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm"
          title="End Date"
        />
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Date</th>
                <th className="px-6 py-3.5">Employee</th>
                <th className="px-6 py-3.5">Department</th>
                <th className="px-6 py-3.5">Punch In</th>
                <th className="px-6 py-3.5">Punch Out</th>
                <th className="px-6 py-3.5">Worked</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-500">
                    Loading attendance logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-slate-500">
                    No attendance logs found.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-medium text-slate-900">
                      {formatDate(log.workDate)}
                    </td>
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
                    <td className="px-6 py-3.5 text-slate-700">{formatDuration(log.workMinutes)}</td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={log.status} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openModal(log)}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        Adjust
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-6 py-3 text-xs text-slate-500">
            <span>
              Page {meta.page} of {meta.totalPages} ({meta.total} logs)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={meta.page <= 1}
                onClick={() => loadLogs(meta.page - 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={meta.page >= meta.totalPages}
                onClick={() => loadLogs(meta.page + 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Adjust / Upsert Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Log or Regularize Attendance"
      >
        <form onSubmit={handleSaveAdjustment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Employee</label>
            <select
              required
              value={adjustForm.employeeId}
              onChange={(e) => setAdjustForm({ ...adjustForm, employeeId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select employee...</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.employeeCode} — {emp.fullName}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Work Date</label>
              <input
                type="date"
                required
                value={adjustForm.workDate}
                onChange={(e) => setAdjustForm({ ...adjustForm, workDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
              <select
                value={adjustForm.status}
                onChange={(e) =>
                  setAdjustForm({ ...adjustForm, status: e.target.value as AttendanceStatus })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="PRESENT">Present</option>
                <option value="LATE">Late</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="ABSENT">Absent</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Punch In Time</label>
              <input
                type="time"
                value={adjustForm.punchInTime}
                onChange={(e) => setAdjustForm({ ...adjustForm, punchInTime: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Punch Out Time</label>
              <input
                type="time"
                value={adjustForm.punchOutTime}
                onChange={(e) => setAdjustForm({ ...adjustForm, punchOutTime: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Audit Note</label>
            <textarea
              rows={2}
              value={adjustForm.notes}
              onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
              placeholder="Reason for manual adjustment..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Log'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
