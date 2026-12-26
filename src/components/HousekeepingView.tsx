import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../lib/api.ts';
import type { HousekeepingStatus, MaintenanceStatus } from '../shared/types.ts';
import {
  LoadingRows,
  Modal,
  SectionHeader,
  StatusLabel,
  btnPrimary,
  btnSecondary,
  inputClass,
  labelClass,
} from './Ui.tsx';

export function HousekeepingView({
  onNotify,
}: {
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [data, setData] = useState<any | null>(null);
  const [rooms, setRooms] = useState<any[]>([]);
  const [tab, setTab] = useState<'tasks' | 'maintenance'>('tasks');
  const [taskOpen, setTaskOpen] = useState(false);
  const [maintOpen, setMaintOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({ roomId: 0, assignedStaffId: '', taskType: 'TURNOVER', priority: 'HIGH', notes: '' });
  const [maintForm, setMaintForm] = useState({ roomId: 0, title: '', description: '', severity: 'MEDIUM' });

  const load = useCallback(async () => {
    try {
      const [hkRes, rRes] = await Promise.all([api.get('/api/housekeeping'), api.get('/api/rooms')]);
      setData(hkRes);
      setRooms(rRes.rooms || []);
      if (rRes.rooms?.[0]) {
        setTaskForm((f) => ({ ...f, roomId: f.roomId || rRes.rooms[0].id }));
        setMaintForm((f) => ({ ...f, roomId: f.roomId || rRes.rooms[0].id }));
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load housekeeping queue.');
    }
  }, [onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  const updateTask = async (id: number, status: HousekeepingStatus) => {
    try {
      await api.put(`/api/housekeeping/tasks/${id}/status`, { status });
      onNotify(
        'success',
        status === 'INSPECTED'
          ? 'Task inspected — room automatically marked Available.'
          : `Task updated to ${status}.`,
      );
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Task update failed.');
    }
  };

  const updateMaint = async (id: number, status: MaintenanceStatus) => {
    try {
      await api.put(`/api/maintenance/${id}/status`, { status });
      onNotify('success', `Maintenance request updated to ${status}.`);
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Maintenance update failed.');
    }
  };

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/housekeeping/tasks', {
        ...taskForm,
        assignedStaffId: taskForm.assignedStaffId ? Number(taskForm.assignedStaffId) : null,
      });
      onNotify('success', 'Housekeeping task assigned.');
      setTaskOpen(false);
      setTaskForm((f) => ({ ...f, notes: '' }));
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not create task.');
    }
  };

  const createMaint = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/api/maintenance', maintForm);
      onNotify('success', 'Maintenance ticket logged.');
      setMaintOpen(false);
      setMaintForm((f) => ({ ...f, title: '', description: '' }));
      load();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not log maintenance ticket.');
    }
  };

  if (!data) {
    return (
      <div>
        <SectionHeader title="Housekeeping & Maintenance" />
        <LoadingRows />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Housekeeping & Maintenance"
        subtitle="Track turnovers, assign staff, inspect rooms to release them for check-in, and manage engineering tickets."
        action={
          <>
            <button type="button" onClick={() => setMaintOpen(true)} className={btnSecondary}>
              <Plus className="w-4 h-4" />
              Log Issue
            </button>
            <button type="button" onClick={() => setTaskOpen(true)} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              Assign Task
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-800 bg-[#0F1629] px-4 py-3">
          <p className="text-xs text-slate-400">Pending Tasks</p>
          <p className="mt-1 font-mono text-xl font-semibold text-amber-400 tabular-nums">
            {data.tasks.filter((t: any) => t.status === 'PENDING').length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0F1629] px-4 py-3">
          <p className="text-xs text-slate-400">In Progress</p>
          <p className="mt-1 font-mono text-xl font-semibold text-blue-400 tabular-nums">
            {data.tasks.filter((t: any) => t.status === 'IN_PROGRESS').length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0F1629] px-4 py-3">
          <p className="text-xs text-slate-400">Inspected Ready</p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-400 tabular-nums">
            {data.tasks.filter((t: any) => t.status === 'INSPECTED').length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0F1629] px-4 py-3">
          <p className="text-xs text-slate-400">Open Maintenance</p>
          <p className="mt-1 font-mono text-xl font-semibold text-red-400 tabular-nums">
            {data.maintenance.filter((m: any) => m.status === 'OPEN' || m.status === 'IN_PROGRESS').length}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#0F1629] border border-slate-800 rounded-lg w-fit">
        <button type="button" onClick={() => setTab('tasks')} className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'tasks' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}>
          Cleaning Tasks ({data.tasks.length})
        </button>
        <button type="button" onClick={() => setTab('maintenance')} className={`px-4 py-1.5 text-xs font-medium rounded-md cursor-pointer ${tab === 'maintenance' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'}`}>
          Maintenance ({data.maintenance.length})
        </button>
      </div>

      {tab === 'tasks' ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-4 py-3 font-medium">Room</th>
                <th className="text-left px-4 py-3 font-medium">Task / Notes</th>
                <th className="text-left px-4 py-3 font-medium">Assigned Staff</th>
                <th className="text-left px-4 py-3 font-medium">Priority</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.tasks.map((t: any) => (
                <tr key={t.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-mono text-xs text-white font-semibold">
                    {t.roomNumber} <span className="text-slate-500 font-sans font-normal">({t.roomStatus})</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-200">
                    {t.taskType.replace('_', ' ')}
                    <p className="text-[11px] text-slate-500">{t.notes}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-300">{t.assignedName}</td>
                  <td className="px-4 py-3"><StatusLabel value={t.priority} /></td>
                  <td className="px-4 py-3"><StatusLabel value={t.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <select
                      aria-label={`Task status for room ${t.roomNumber}`}
                      value={t.status}
                      onChange={(e) => updateTask(t.id, e.target.value as HousekeepingStatus)}
                      className="bg-[#0A101F] border border-slate-700 rounded-md px-2 py-1 text-xs text-slate-200"
                    >
                      {['PENDING', 'IN_PROGRESS', 'COMPLETED', 'INSPECTED'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0F1629]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs text-slate-400 bg-[#0A101F]/60">
                <th className="text-left px-4 py-3 font-medium">Room</th>
                <th className="text-left px-4 py-3 font-medium">Issue</th>
                <th className="text-left px-4 py-3 font-medium">Reported By</th>
                <th className="text-left px-4 py-3 font-medium">Severity</th>
                <th className="text-left px-4 py-3 font-medium">Status</th>
                <th className="text-right px-4 py-3 font-medium">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {data.maintenance.map((m: any) => (
                <tr key={m.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3 font-mono text-xs text-white font-semibold">{m.roomNumber}</td>
                  <td className="px-4 py-3 text-xs text-slate-200">
                    {m.title}
                    <p className="text-[11px] text-slate-500">{m.description}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">{m.reporterName}</td>
                  <td className="px-4 py-3"><StatusLabel value={m.severity} /></td>
                  <td className="px-4 py-3"><StatusLabel value={m.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <select
                      aria-label={`Maintenance status for ${m.title}`}
                      value={m.status}
                      onChange={(e) => updateMaint(m.id, e.target.value as MaintenanceStatus)}
                      className="bg-[#0A101F] border border-slate-700 rounded-md px-2 py-1 text-xs text-slate-200"
                    >
                      {['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={taskOpen} title="Assign Housekeeping Task" onClose={() => setTaskOpen(false)}>
        <form onSubmit={createTask} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="hk-rm" className={labelClass}>Room</label>
              <select id="hk-rm" className={inputClass} value={taskForm.roomId} onChange={(e) => setTaskForm({ ...taskForm, roomId: Number(e.target.value) })}>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>Room {r.roomNumber} ({r.status})</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="hk-stf" className={labelClass}>Assign To</label>
              <select id="hk-stf" className={inputClass} value={taskForm.assignedStaffId} onChange={(e) => setTaskForm({ ...taskForm, assignedStaffId: e.target.value })}>
                <option value="">Unassigned</option>
                {data.staffList.map((s: any) => (
                  <option key={s.id} value={s.id}>{s.fullName}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="hk-type" className={labelClass}>Task Type</label>
              <select id="hk-type" className={inputClass} value={taskForm.taskType} onChange={(e) => setTaskForm({ ...taskForm, taskType: e.target.value })}>
                <option value="TURNOVER">Turnover</option>
                <option value="DAILY">Daily Refresh</option>
                <option value="DEEP_CLEAN">Deep Clean</option>
                <option value="INSPECTION">Inspection</option>
              </select>
            </div>
            <div>
              <label htmlFor="hk-prio" className={labelClass}>Priority</label>
              <select id="hk-prio" className={inputClass} value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}>
                <option value="LOW">Low</option>
                <option value="NORMAL">Normal</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="hk-notes" className={labelClass}>Notes</label>
            <input id="hk-notes" className={inputClass} value={taskForm.notes} onChange={(e) => setTaskForm({ ...taskForm, notes: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTaskOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Assign Task</button>
          </div>
        </form>
      </Modal>

      <Modal open={maintOpen} title="Log Maintenance Request" onClose={() => setMaintOpen(false)}>
        <form onSubmit={createMaint} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="mt-rm" className={labelClass}>Room</label>
              <select id="mt-rm" className={inputClass} value={maintForm.roomId} onChange={(e) => setMaintForm({ ...maintForm, roomId: Number(e.target.value) })}>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>Room {r.roomNumber}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mt-sev" className={labelClass}>Severity</label>
              <select id="mt-sev" className={inputClass} value={maintForm.severity} onChange={(e) => setMaintForm({ ...maintForm, severity: e.target.value })}>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="mt-title" className={labelClass}>Issue Title</label>
            <input id="mt-title" required className={inputClass} value={maintForm.title} onChange={(e) => setMaintForm({ ...maintForm, title: e.target.value })} />
          </div>
          <div>
            <label htmlFor="mt-desc" className={labelClass}>Details</label>
            <textarea id="mt-desc" rows={2} className={inputClass} value={maintForm.description} onChange={(e) => setMaintForm({ ...maintForm, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMaintOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Submit Ticket</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
