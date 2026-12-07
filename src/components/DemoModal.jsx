import { useEffect, useState } from 'react';
import Modal from './Modal';
import { apiRequest } from '../api/client';
import { DEMO_STATUSES, todayISO } from '../constants/statuses';
import { useAuth } from '../context/AuthContext';

export default function DemoModal({
  isOpen,
  onClose,
  onSaved,
  dsaId = null,
  dsaName = '',
  initialData = null,
}) {
  const { user } = useAuth();
  const [dsas, setDsas] = useState([]);
  const [form, setForm] = useState({
    dsa_id: '',
    demo_date: todayISO(),
    demo_time: '11:00',
    assigned_person: '',
    meeting_link: '',
    notes: '',
    feedback: '',
    status: 'Scheduled',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialData) {
      setForm({
        dsa_id: String(initialData.dsa_id),
        demo_date: String(initialData.demo_date).slice(0, 10),
        demo_time: String(initialData.demo_time).slice(0, 5),
        assigned_person: initialData.assigned_person || '',
        meeting_link: initialData.meeting_link || '',
        notes: initialData.notes || '',
        feedback: initialData.feedback || '',
        status: initialData.status || 'Scheduled',
      });
    } else {
      setForm({
        dsa_id: dsaId ? String(dsaId) : '',
        demo_date: todayISO(),
        demo_time: '11:00',
        assigned_person: user?.name || '',
        meeting_link: '',
        notes: '',
        feedback: '',
        status: 'Scheduled',
      });
    }

    if (!dsaId && !initialData) {
      apiRequest('/dsas?limit=100')
        .then((res) => setDsas(res.dsas || []))
        .catch(() => setDsas([]));
    }
  }, [isOpen, dsaId, initialData, user]);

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
        res = await apiRequest(`/demos/${initialData.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        res = await apiRequest('/demos', {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            dsa_id: Number(form.dsa_id),
          }),
        });
      }
      onSaved(res.demo);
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
          ? `Edit Demo — ${initialData.dsa_name || dsaName}`
          : dsaId
          ? `Schedule Demo — ${dsaName}`
          : 'Schedule Demo'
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
              Demo Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              name="demo_date"
              required
              value={form.demo_date}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Demo Time <span className="text-red-500">*</span>
            </label>
            <input
              type="time"
              name="demo_time"
              required
              value={form.demo_time}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Assigned Person <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="assigned_person"
            required
            value={form.assigned_person}
            onChange={handleChange}
            placeholder="Sales rep conducting the demo"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Meeting Link (Optional)
          </label>
          <input
            type="url"
            name="meeting_link"
            value={form.meeting_link}
            onChange={handleChange}
            placeholder="https://meet.google.com/..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {initialData && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Demo Status</label>
            <select
              name="status"
              value={form.status}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {DEMO_STATUSES.map((st) => (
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
            placeholder="Demo agenda or key topics to cover..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {initialData && (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Demo Feedback
            </label>
            <textarea
              name="feedback"
              rows={2}
              value={form.feedback}
              onChange={handleChange}
              placeholder="Post-demo feedback and DSA reaction..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        )}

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
            {saving ? 'Saving...' : initialData ? 'Update Demo' : 'Schedule Demo'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

