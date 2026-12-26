import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, Plus } from 'lucide-react';
import { api } from '../lib/api.ts';
import { formatCurrency, todayIsoDate } from '../shared/domain.ts';
import {
  LoadingRows,
  Modal,
  SectionHeader,
  StatusLabel,
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from './Ui.tsx';

export function StaffView({
  onNotify,
}: {
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [data, setData] = useState<any | null>(null);
  const [tab, setTab] = useState<'directory' | 'attendance' | 'salaries' | 'leaves'>('directory');
  const [addOpen, setAddOpen] = useState(false);
  const [attOpen, setAttOpen] = useState(false);
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', departmentId: 2, jobTitle: '', baseSalary: 50000, roleId: 3 });
  const [attForm, setAttForm] = useState({ staffId: 0, attendanceDate: todayIsoDate(), checkIn: '09:00', status: 'PRESENT' });

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/staff');
      setData(res);
      if (res.staff?.[0]) {
        setAttForm((f) => ({ ...f, staffId: f.staffId || res.staff[0].id }));
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load staff portal.');
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/staff', form);
      onNotify('success', `${form.fullName} added to staff directory.`);
      setAddOpen(false);
      setForm({ fullName: '', email: '', phone: '', departmentId: 2, jobTitle: '', baseSalary: 50000, roleId: 3 });
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to register staff.');
    }
  };

  const handleLogAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/staff/attendance', attForm);
      onNotify('success', 'Attendance record saved.');
      setAttOpen(false);
      setTab('attendance');
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not save attendance.');
    }
  };

  const reviewLeave = async (id: number, status: 'APPROVED' | 'REJECTED') => {
    try {
      await api.put(`/api/staff/leaves/${id}`, { status });
      onNotify('success', `Leave request ${status.toLowerCase()}.`);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update leave request.');
    }
  };

  const paySalary = async (id: number) => {
    try {
      await api.post(`/api/staff/salaries/${id}/pay`);
      onNotify('success', 'Salary marked as paid.');
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not record salary payout.');
    }
  };

  if (!data) {
    return (
      <div>
        <SectionHeader title="Staff & HR Management" />
        <LoadingRows />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Staff & HR Management"
        subtitle="Manage employees, departments, daily attendance, payroll disbursements, and leave requests."
        action={
          <>
            <button type="button" onClick={() => setAttOpen(true)} className={btnSecondary}>
              <CalendarCheck className="w-4 h-4" />
              Log Attendance
            </button>
            <button type="button" onClick={() => setAddOpen(true)} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              Add Employee
            </button>
          </>
        }
      />

      <div className="flex items-center gap-1 p-1 bg-[#0F1629] border border-slate-800 rounded-lg w-fit overflow-x-auto">
        {(['directory', 'attendance', 'salaries', 'leaves'] as const).map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${tab === k ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}>
            {k === 'directory' ? `Directory (${data.staff.length})` : k === 'attendance' ? 'Attendance' : k === 'salaries' ? 'Payroll' : `Leaves (${data.leaves.length})`}
          </button>
        ))}
      </div>

      {tab === 'directory' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-4 py-3 font-medium">Code</th>
                <th className="text-left px-4 py-3 font-medium">Employee</th>
                <th className="text-left px-4 py-3 font-medium">Department</th>
                <th className="text-left px-4 py-3 font-medium">Role</th>
                <th className="text-right px-4 py-3 font-medium">Base Salary</th>
                <th className="text-right px-4 py-3 font-medium">Perf.</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.staff.map((s: any) => (
                <tr key={s.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{s.employeeCode}</td>
                  <td className="px-4 py-3 text-xs text-white font-medium">
                    {s.fullName}
                    <p className="text-[11px] font-normal text-slate-500">{s.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-300">{s.departmentName}</td>
                  <td className="px-4 py-3 text-xs text-slate-400">{s.jobTitle}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-white">{formatCurrency(s.baseSalary)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-emerald-400">{s.performanceScore}%</td>
                  <td className="px-4 py-3"><StatusLabel value={s.employmentStatus} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-4 py-3 font-medium">Employee</th>
                <th className="text-left px-4 py-3 font-medium">Date</th>
                <th className="text-left px-4 py-3 font-medium">Check In</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.attendance.map((a: any) => (
                <tr key={a.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 text-xs text-white">{a.staffName} <span className="font-mono text-slate-500">({a.employeeCode})</span></td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{a.attendanceDate}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-300">{a.checkIn || '—'}</td>
                  <td className="px-4 py-3"><StatusLabel value={a.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'salaries' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-4 py-3 font-medium">Employee</th>
                <th className="text-left px-4 py-3 font-medium">Period</th>
                <th className="text-right px-4 py-3 font-medium">Base</th>
                <th className="text-right px-4 py-3 font-medium">Bonus</th>
                <th className="text-right px-4 py-3 font-medium">Net Salary</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.salaries.map((sr: any) => (
                <tr key={sr.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 text-xs text-white">{sr.staffName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{sr.payPeriod}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-300">{formatCurrency(sr.baseSalary)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-emerald-400">{formatCurrency(sr.bonus)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-white font-semibold">{formatCurrency(sr.netSalary)}</td>
                  <td className="px-4 py-3"><StatusLabel value={sr.status} /></td>
                  <td className="px-4 py-3 text-right">
                    {sr.status === 'PENDING' && (
                      <button type="button" onClick={() => paySalary(sr.id)} className={`${btnPrimary} py-1 px-2.5 text-xs`}>
                        Mark Paid
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'leaves' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-4 py-3 font-medium">Employee</th>
                <th className="text-left px-4 py-3 font-medium">Type</th>
                <th className="text-left px-4 py-3 font-medium">Dates</th>
                <th className="text-left px-4 py-3 font-medium">Reason</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.leaves.map((l: any) => (
                <tr key={l.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 text-xs text-white">{l.staffName}</td>
                  <td className="px-4 py-3 text-xs text-slate-300">{l.leaveType}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{l.startDate} → {l.endDate}</td>
                  <td className="px-4 py-3 text-xs text-slate-400">{l.reason}</td>
                  <td className="px-4 py-3"><StatusLabel value={l.status} /></td>
                  <td className="px-4 py-3 text-right">
                    {l.status === 'PENDING' && (
                      <div className="inline-flex gap-1.5">
                        <button type="button" onClick={() => reviewLeave(l.id, 'APPROVED')} className={`${btnPrimary} py-1 px-2.5 text-xs`}>Approve</button>
                        <button type="button" onClick={() => reviewLeave(l.id, 'REJECTED')} className={btnDanger}>Reject</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={addOpen} title="Register Employee" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label htmlFor="st-name" className={labelClass}>Full Name</label>
            <input id="st-name" required className={inputClass} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="st-email" className={labelClass}>Email</label>
              <input id="st-email" type="email" required className={inputClass} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label htmlFor="st-phone" className={labelClass}>Phone</label>
              <input id="st-phone" required className={inputClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="st-dept" className={labelClass}>Department</label>
              <select id="st-dept" className={inputClass} value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: Number(e.target.value) })}>
                {data.departments.map((d: any) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="st-sal" className={labelClass}>Monthly Salary</label>
              <input id="st-sal" type="number" min={10000} required className={inputClass} value={form.baseSalary} onChange={(e) => setForm({ ...form, baseSalary: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label htmlFor="st-title" className={labelClass}>Job Title</label>
            <input id="st-title" required className={inputClass} value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} placeholder="Concierge Officer" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Register Employee</button>
          </div>
        </form>
      </Modal>

      <Modal open={attOpen} title="Log Staff Attendance" onClose={() => setAttOpen(false)} maxWidth="max-w-md">
        <form onSubmit={handleLogAttendance} className="space-y-4">
          <div>
            <label htmlFor="att-staff" className={labelClass}>Employee</label>
            <select id="att-staff" required className={inputClass} value={attForm.staffId} onChange={(e) => setAttForm({ ...attForm, staffId: Number(e.target.value) })}>
              {data.staff.map((s: any) => (
                <option key={s.id} value={s.id}>{s.fullName} ({s.employeeCode})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="att-date" className={labelClass}>Date</label>
              <input id="att-date" type="date" required className={inputClass} value={attForm.attendanceDate} onChange={(e) => setAttForm({ ...attForm, attendanceDate: e.target.value })} />
            </div>
            <div>
              <label htmlFor="att-in" className={labelClass}>Check-in Time</label>
              <input id="att-in" type="time" className={inputClass} value={attForm.checkIn} onChange={(e) => setAttForm({ ...attForm, checkIn: e.target.value })} />
            </div>
          </div>
          <div>
            <label htmlFor="att-status" className={labelClass}>Status</label>
            <select id="att-status" className={inputClass} value={attForm.status} onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}>
              <option value="PRESENT">Present</option>
              <option value="HALF_DAY">Half Day</option>
              <option value="LEAVE">On Leave</option>
              <option value="ABSENT">Absent</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAttOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Save Attendance</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
