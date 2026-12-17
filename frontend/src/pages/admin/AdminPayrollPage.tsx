import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, Play } from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import { formatCurrency, formatMonthYear } from '../../lib/format';
import { PayrollRecord } from '../../types';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';

export function AdminPayrollPage() {
  const { showToast } = useToast();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [records, setRecords] = useState<PayrollRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const loadPayrolls = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<PayrollRecord[]>(
        `/payroll?month=${month}&year=${year}&limit=100`,
      );
      setRecords(res.data);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load payroll', 'error');
    } finally {
      setLoading(false);
    }
  }, [month, year, showToast]);

  useEffect(() => {
    loadPayrolls();
  }, [loadPayrolls]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await apiRequest('/payroll/generate', {
        method: 'POST',
        body: JSON.stringify({ month, year }),
      });
      showToast(`Payroll generated for ${formatMonthYear(month, year)}`);
      loadPayrolls();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Generation failed', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleMarkPaid = async (id: string) => {
    try {
      await apiRequest(`/payroll/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'PAID' }),
      });
      showToast('Payroll marked as PAID');
      loadPayrolls();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Update failed', 'error');
    }
  };

  const exportCsv = () => {
    if (records.length === 0) return;
    const headers = [
      'Employee Code',
      'Name',
      'Department',
      'Month',
      'Year',
      'Working Days',
      'Present Days',
      'Half Days',
      'Absent Days',
      'Gross Salary',
      'Fixed Deductions',
      'Attendance Deduction',
      'Net Salary',
      'Status',
    ];
    const lines = records.map((r) => [
      r.employeeCode,
      `"${r.fullName}"`,
      `"${r.department}"`,
      r.month,
      r.year,
      r.workingDays,
      r.presentDays,
      r.halfDays,
      r.absentDays,
      r.grossSalary,
      r.deductions,
      r.attendanceDeduction,
      r.netSalary,
      r.status,
    ]);
    const csv = [headers.join(','), ...lines.map((l) => l.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `payroll-${year}-${String(month).padStart(2, '0')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const totalGross = records.reduce((s, r) => s + r.grossSalary, 0);
  const totalNet = records.reduce((s, r) => s + r.netSalary, 0);
  const paidCount = records.filter((r) => r.status === 'PAID').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Payroll & Salary Ledger</h1>
          <p className="text-sm text-slate-500 mt-1">
            Generate monthly salaries directly from PostgreSQL attendance logs and mark payouts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            <Play className="h-4 w-4" />
            {generating ? 'Generating...' : 'Generate Payroll'}
          </button>

          <button
            type="button"
            onClick={exportCsv}
            disabled={records.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Gross ({formatMonthYear(month, year)})
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{formatCurrency(totalGross)}</p>
        </div>
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Net Payable
          </p>
          <p className="mt-2 text-2xl font-bold text-indigo-600">{formatCurrency(totalNet)}</p>
        </div>
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Disbursement Progress
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-600">
            {paidCount} / {records.length} Paid
          </p>
        </div>
      </div>

      {/* Payroll Table */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Employee</th>
                <th className="px-6 py-3.5">Attendance (P / H / A)</th>
                <th className="px-6 py-3.5">Gross</th>
                <th className="px-6 py-3.5">Fixed + Att. Deductions</th>
                <th className="px-6 py-3.5">Net Payable</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-500">
                    Loading payroll records...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-500">
                    No payroll generated for {formatMonthYear(month, year)} yet. Click
                    &ldquo;Generate Payroll&rdquo; above.
                  </td>
                </tr>
              ) : (
                records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-slate-900">{rec.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {rec.employeeCode} · {rec.department}
                      </p>
                    </td>
                    <td className="px-6 py-4 text-slate-700 font-mono text-xs">
                      {rec.presentDays}P / {rec.halfDays}H / {rec.absentDays}A ({rec.workingDays}d)
                    </td>
                    <td className="px-6 py-4 text-slate-700">{formatCurrency(rec.grossSalary)}</td>
                    <td className="px-6 py-4 text-rose-600 text-xs">
                      <p>-{formatCurrency(rec.deductions + rec.attendanceDeduction)}</p>
                      <p className="text-slate-400">
                        ({formatCurrency(rec.deductions)} fixed ·{' '}
                        {formatCurrency(rec.attendanceDeduction)} att.)
                      </p>
                    </td>
                    <td className="px-6 py-4 font-bold text-slate-900">
                      {formatCurrency(rec.netSalary)}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={rec.status} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      {rec.status !== 'PAID' ? (
                        <button
                          type="button"
                          onClick={() => handleMarkPaid(rec.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Mark Paid
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Disbursed</span>
                      )}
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
