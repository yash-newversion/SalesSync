import { useEffect, useState } from 'react';
import Modal from './Modal';
import { apiRequest } from '../api/client';
import { FOLLOWUP_STATUSES, todayISO } from '../constants/statuses';

export default function FollowupModal({
  isOpen,
  onClose,
  onSaved,
  dsaId = null,
  dsaName = '',
  initialData = null,
}) {
  const [dsas, setDsas] = useState([]);
  const [form, setForm] = useState({
    dsa_id: '',
    followup_date: todayISO(),
    followup_time: '10:30',
    reason: '',
    notes: '',
    status: 'Pending',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialData) {
      setForm({
        dsa_id: String(initialData.dsa_id),
        followup_date: String(initialData.followup_date).slice(0, 10),
        followup_time: String(initialData.followup_time).slice(0, 5),
        reason: initialData.reason || '',
        notes: initialData.notes || '',
        status: initialData.status || 'Pending',
      });
    } else {
      setForm({
        dsa_id: dsaId ? String(dsaId) : '',
        followup_date: todayISO(),
        followup_time: '10:30',
        reason: '',
        notes: '',
        status: 'Pending',
      });
    }

    if (!dsaId && !initialData) {
      apiRequest('/dsas?limit=100')
        .then((res) => setDsas(res.dsas || []))
        .catch(() => setDsas([]));
    }
  }, [isOpen, dsaId, initialData]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      let res;
      if (initialData?.id) {
        res = await apiRequest(`/followups/${initialData.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        res = await apiRequest('/followups', {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            dsa_id: Number(form.dsa_id),
          }),
        });
      }
      onSaved(res.followup);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        initialData
          ? `Edit Follow-up — ${initialData.dsa_name || dsaName}`
          : dsaId
          ? `Add Follow-up — ${dsaName}`
          : 'Add Follow-up'
      }
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </div>
        )}

        {!dsaId && !initialData && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Select DSA <span className="text-red-500">*</span>
            </label>
            <select
              name="dsa_id"
              required
              value={form.dsa_id}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- Choose a DSA --</option>
              {dsas.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name} ({d.mobile_number})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Follow-up Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              name="followup_date"
              required
              value={form.followup_date}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Follow-up Time <span className="text-red-500">*</span>
            </label>
            <input
              type="time"
              name="followup_time"
              required
              value={form.followup_time}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Reason for Follow-up <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="reason"
            required
            value={form.reason}
            onChange={handleChange}
            placeholder="e.g. Confirm demo availability, Answer commission question"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {initialData && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
            <select
              name="status"
              value={form.status}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {FOLLOWUP_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
          <textarea
            name="notes"
            rows={2}
            value={form.notes}
            onChange={handleChange}
            placeholder="Additional reminders or context..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : initialData ? 'Update Follow-up' : 'Save Follow-up'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

