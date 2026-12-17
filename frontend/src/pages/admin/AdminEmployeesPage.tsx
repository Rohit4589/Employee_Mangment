import React, { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Search, UserCheck, UserX } from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import { formatCurrency } from '../../lib/format';
import { ApiMeta, Employee, EmployeeStatus } from '../../types';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useToast } from '../../components/ui/Toast';

interface EmployeeFormState {
  email: string;
  password: string;
  employeeCode: string;
  fullName: string;
  department: string;
  designation: string;
  phone: string;
  joiningDate: string;
  baseSalary: string;
  hraAllowance: string;
  otherAllowance: string;
  pfDeduction: string;
  taxDeduction: string;
}

const EMPTY_FORM: EmployeeFormState = {
  email: '',
  password: '',
  employeeCode: '',
  fullName: '',
  department: 'Engineering',
  designation: '',
  phone: '',
  joiningDate: new Date().toISOString().slice(0, 10),
  baseSalary: '60000',
  hraAllowance: '12000',
  otherAllowance: '5000',
  pfDeduction: '2500',
  taxDeduction: '3500',
};

export function AdminEmployeesPage() {
  const { showToast } = useToast();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [meta, setMeta] = useState<ApiMeta>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [form, setForm] = useState<EmployeeFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadEmployees = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);

      const res = await apiRequest<Employee[], ApiMeta>(`/employees?${params.toString()}`);
      setEmployees(res.data);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load employees', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, showToast]);

  useEffect(() => {
    loadEmployees(1);
  }, [loadEmployees]);

  const getNextEmployeeCode = () => {
    const maxNum = employees.reduce((max, emp) => {
      const match = /^EMP-(\d+)$/i.exec(emp.employeeCode);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0);
    return `EMP-${String(maxNum + 1).padStart(3, '0')}`;
  };

  const openCreateModal = () => {
    setEditingEmployee(null);
    setFormError('');
    setShowPassword(false);
    setForm({ ...EMPTY_FORM, employeeCode: getNextEmployeeCode() });
    setModalOpen(true);
  };

  const openEditModal = (emp: Employee) => {
    setEditingEmployee(emp);
    setFormError('');
    setShowPassword(false);
    setForm({
      email: emp.email,
      password: '',
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      department: emp.department,
      designation: emp.designation,
      phone: emp.phone || '',
      joiningDate: emp.joiningDate.slice(0, 10),
      baseSalary: String(emp.baseSalary),
      hraAllowance: String(emp.hraAllowance),
      otherAllowance: String(emp.otherAllowance),
      pfDeduction: String(emp.pfDeduction),
      taxDeduction: String(emp.taxDeduction),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      if (editingEmployee) {
        const trimmedPassword = form.password.trim();
        await apiRequest(`/employees/${editingEmployee.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: form.fullName,
            department: form.department,
            designation: form.designation,
            phone: form.phone || null,
            joiningDate: form.joiningDate,
            baseSalary: Number(form.baseSalary),
            hraAllowance: Number(form.hraAllowance),
            otherAllowance: Number(form.otherAllowance),
            pfDeduction: Number(form.pfDeduction),
            taxDeduction: Number(form.taxDeduction),
            ...(trimmedPassword ? { password: trimmedPassword } : {}),
          }),
        });
        showToast(
          trimmedPassword
            ? 'Employee updated and password reset'
            : 'Employee updated successfully',
        );
      } else {
        await apiRequest('/employees', {
          method: 'POST',
          body: JSON.stringify({
            email: form.email,
            password: form.password,
            role: 'EMPLOYEE',
            employeeCode: form.employeeCode,
            fullName: form.fullName,
            department: form.department,
            designation: form.designation,
            phone: form.phone || null,
            joiningDate: form.joiningDate,
            baseSalary: Number(form.baseSalary),
            hraAllowance: Number(form.hraAllowance),
            otherAllowance: Number(form.otherAllowance),
            pfDeduction: Number(form.pfDeduction),
            taxDeduction: Number(form.taxDeduction),
          }),
        });
        showToast('Employee created successfully');
      }
      setModalOpen(false);
      loadEmployees(meta.page);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Save failed';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (emp: Employee) => {
    const nextStatus: EmployeeStatus = emp.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await apiRequest(`/employees/${emp.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      showToast(`Employee marked ${nextStatus}`);
      loadEmployees(meta.page);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Status update failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Employees Directory</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage employee profiles, roles, and monthly compensation structures.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Employee
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, code, email, or designation..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="ON_LEAVE">On Leave</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Employee</th>
                <th className="px-6 py-3.5">Department</th>
                <th className="px-6 py-3.5">Base + Allowances</th>
                <th className="px-6 py-3.5">Est. Net Salary</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                    Loading employees...
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                    No employees matched your filter.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-slate-900">{emp.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {emp.employeeCode} · {emp.email}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-medium text-slate-800">{emp.department}</p>
                      <p className="text-xs text-slate-500">{emp.designation}</p>
                    </td>
                    <td className="px-6 py-4 text-slate-700">
                      <p>{formatCurrency(emp.grossSalary)}</p>
                      <p className="text-xs text-slate-400">
                        Deductions: {formatCurrency(emp.totalDeductions)}
                      </p>
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      {formatCurrency(emp.estimatedNetSalary)}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge status={emp.status} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(emp)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                          title="Edit employee"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {emp.role !== 'ADMIN' && (
                          <button
                            type="button"
                            onClick={() => toggleStatus(emp)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title={emp.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          >
                            {emp.status === 'ACTIVE' ? (
                              <UserX className="h-4 w-4 text-rose-500" />
                            ) : (
                              <UserCheck className="h-4 w-4 text-emerald-600" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEmployee ? `Edit ${editingEmployee.fullName}` : 'Add New Employee'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800">
              {formError}
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            {!editingEmployee ? (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Initial Password *</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 pl-3 pr-9 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Employee Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="EMP-006"
                    value={form.employeeCode}
                    onChange={(e) => setForm({ ...form, employeeCode: e.target.value.toUpperCase() })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Login Email</label>
                  <input
                    type="email"
                    disabled
                    value={form.email}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Reset Password <span className="font-normal text-slate-400">(optional, min 8 chars)</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      minLength={8}
                      placeholder="Leave blank to keep current password"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 pl-3 pr-9 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Department *</label>
              <input
                type="text"
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Designation *</label>
              <input
                type="text"
                required
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Joining Date *</label>
              <input
                type="date"
                required
                value={form.joiningDate}
                onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Monthly Compensation Structure (INR)
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Base Salary</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.baseSalary}
                  onChange={(e) => setForm({ ...form, baseSalary: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">HRA Allowance</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.hraAllowance}
                  onChange={(e) => setForm({ ...form, hraAllowance: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Other Allowance</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.otherAllowance}
                  onChange={(e) => setForm({ ...form, otherAllowance: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">PF Deduction</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.pfDeduction}
                  onChange={(e) => setForm({ ...form, pfDeduction: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Tax Deduction</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.taxDeduction}
                  onChange={(e) => setForm({ ...form, taxDeduction: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingEmployee ? 'Update Employee' : 'Create Employee'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
