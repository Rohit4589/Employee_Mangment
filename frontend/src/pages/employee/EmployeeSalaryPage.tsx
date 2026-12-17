import { useEffect, useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import { formatCurrencyExact, formatMonthYear } from '../../lib/format';
import { CurrentSalaryResponse, PayrollRecord } from '../../types';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';

export function EmployeeSalaryPage() {
  const { showToast } = useToast();
  const [current, setCurrent] = useState<CurrentSalaryResponse | null>(null);
  const [history, setHistory] = useState<PayrollRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPayslip, setSelectedPayslip] = useState<PayrollRecord | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<CurrentSalaryResponse>('/payroll/me/current'),
      apiRequest<PayrollRecord[]>('/payroll/me/history'),
    ])
      .then(([currRes, histRes]) => {
        setCurrent(currRes.data);
        setHistory(histRes.data);
      })
      .catch((err) =>
        showToast(err instanceof ApiError ? err.message : 'Failed to load salary data', 'error'),
      )
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading salary details...</div>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Salary & Payslips</h1>
        <p className="text-sm text-slate-500 mt-1">
          Live current-month earnings breakdown and finalized historical payslips.
        </p>
      </div>

      {current && (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-5 bg-slate-50/60">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Live Current Month Estimate
              </p>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                {formatMonthYear(current.month, current.year)}
              </h2>
            </div>
            <div className="flex items-center gap-6">
              <div className="text-right">
                <p className="text-xs text-slate-500">Earned To Date</p>
                <p className="text-xl font-bold text-emerald-600">
                  {formatCurrencyExact(current.breakdown.earnedNetToDate)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Projected Month Net</p>
                <p className="text-xl font-bold text-slate-900">
                  {formatCurrencyExact(current.breakdown.projectedMonthNet)}
                </p>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-100">
            {/* Earnings */}
            <div className="p-6 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Monthly Earnings Structure
              </h3>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Basic Salary</span>
                  <span className="font-medium text-slate-900">
                    {formatCurrencyExact(current.breakdown.baseSalary)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">HRA Allowance</span>
                  <span className="font-medium text-slate-900">
                    {formatCurrencyExact(current.breakdown.hraAllowance)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Other Allowances</span>
                  <span className="font-medium text-slate-900">
                    {formatCurrencyExact(current.breakdown.otherAllowance)}
                  </span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-slate-100 font-bold text-slate-900">
                  <span>Gross Monthly Earnings</span>
                  <span>{formatCurrencyExact(current.breakdown.grossSalary)}</span>
                </div>
              </div>
            </div>

            {/* Deductions & Attendance */}
            <div className="p-6 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Deductions & Attendance Impact
              </h3>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Provident Fund (PF)</span>
                  <span className="font-medium text-rose-600">
                    -{formatCurrencyExact(current.breakdown.pfDeduction)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Income Tax (TDS)</span>
                  <span className="font-medium text-rose-600">
                    -{formatCurrencyExact(current.breakdown.taxDeduction)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    Attendance Deduction ({current.attendance.halfDays} half,{' '}
                    {current.attendance.explicitAbsentDays} absent)
                  </span>
                  <span className="font-medium text-rose-600">
                    -{formatCurrencyExact(current.breakdown.attendanceDeductionLive)}
                  </span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-slate-100 font-bold text-indigo-600">
                  <span>Projected Net Payout</span>
                  <span>{formatCurrencyExact(current.breakdown.projectedMonthNet)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Historical Payslips */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">Finalized Payslips</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Pay Period</th>
                <th className="px-6 py-3.5">Paid Days</th>
                <th className="px-6 py-3.5">Gross</th>
                <th className="px-6 py-3.5">Total Deductions</th>
                <th className="px-6 py-3.5">Net Paid</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Payslip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-500">
                    No finalized monthly payslips available yet.
                  </td>
                </tr>
              ) : (
                history.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-semibold text-slate-900">
                      {formatMonthYear(rec.month, rec.year)}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">
                      {rec.presentDays + rec.halfDays * 0.5} / {rec.workingDays} days
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">
                      {formatCurrencyExact(rec.grossSalary)}
                    </td>
                    <td className="px-6 py-3.5 text-rose-600">
                      -{formatCurrencyExact(rec.deductions + rec.attendanceDeduction)}
                    </td>
                    <td className="px-6 py-3.5 font-bold text-slate-900">
                      {formatCurrencyExact(rec.netSalary)}
                    </td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={rec.status} />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedPayslip(rec)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Payslip Modal */}
      <Modal
        open={Boolean(selectedPayslip)}
        onClose={() => setSelectedPayslip(null)}
        title={
          selectedPayslip
            ? `Payslip — ${formatMonthYear(selectedPayslip.month, selectedPayslip.year)}`
            : 'Payslip'
        }
      >
        {selectedPayslip && (
          <div className="space-y-5">
            <div className="flex justify-between items-start border-b border-slate-200 pb-4">
              <div>
                <h4 className="text-lg font-bold text-slate-900">{selectedPayslip.fullName}</h4>
                <p className="text-xs text-slate-500">
                  {selectedPayslip.employeeCode} · {selectedPayslip.designation} (
                  {selectedPayslip.department})
                </p>
              </div>
              <StatusBadge status={selectedPayslip.status} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm bg-slate-50 p-4 rounded-xl">
              <div>
                <span className="text-xs text-slate-500 block">Working Days</span>
                <span className="font-semibold">{selectedPayslip.workingDays}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Present / Half / Absent</span>
                <span className="font-semibold">
                  {selectedPayslip.presentDays} / {selectedPayslip.halfDays} /{' '}
                  {selectedPayslip.absentDays}
                </span>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Base Salary</span>
                <span>{formatCurrencyExact(selectedPayslip.baseSalary)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Allowances</span>
                <span>{formatCurrencyExact(selectedPayslip.allowances)}</span>
              </div>
              <div className="flex justify-between font-semibold border-t border-slate-100 pt-2">
                <span>Gross Salary</span>
                <span>{formatCurrencyExact(selectedPayslip.grossSalary)}</span>
              </div>
              <div className="flex justify-between text-rose-600">
                <span>Statutory Deductions (PF + Tax)</span>
                <span>-{formatCurrencyExact(selectedPayslip.deductions)}</span>
              </div>
              <div className="flex justify-between text-rose-600">
                <span>Attendance Deduction</span>
                <span>-{formatCurrencyExact(selectedPayslip.attendanceDeduction)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-slate-900 border-t border-slate-200 pt-3">
                <span>Net Payable</span>
                <span>{formatCurrencyExact(selectedPayslip.netSalary)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Printer className="h-4 w-4" />
                Print Payslip
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
