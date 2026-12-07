import { useEffect, useState } from 'react';
import Modal from './Modal';
import { apiRequest } from '../api/client';
import {
  COMMUNICATION_TYPES,
  DSA_STATUSES,
  INTEREST_LEVELS,
  nowTimeHHMM,
  todayISO,
} from '../constants/statuses';

export default function ConversationModal({
  isOpen,
  onClose,
  onSaved,
  dsaId = null,
  dsaName = '',
  currentStatus = '',
}) {
  const [dsas, setDsas] = useState([]);
  const [form, setForm] = useState({
    dsa_id: '',
    conversation_date: todayISO(),
    conversation_time: nowTimeHHMM(),
    communication_type: 'Phone Call',
    summary: '',
    detailed_notes: '',
    questions_asked: '',
    objections: '',
    interest_level: 'Medium',
    outcome: '',
    next_action: '',
    follow_up_date: '',
    dsa_status: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setForm({
      dsa_id: dsaId ? String(dsaId) : '',
      conversation_date: todayISO(),
      conversation_time: nowTimeHHMM(),
      communication_type: 'Phone Call',
      summary: '',
      detailed_notes: '',
      questions_asked: '',
      objections: '',
      interest_level: 'Medium',
      outcome: '',
      next_action: '',
      follow_up_date: '',
      dsa_status: currentStatus || '',
    });

    if (!dsaId) {
      apiRequest('/dsas?limit=100')
        .then((res) => setDsas(res.dsas || []))
        .catch(() => setDsas([]));
    }
  }, [isOpen, dsaId, currentStatus]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        dsa_id: Number(form.dsa_id),
        follow_up_date: form.follow_up_date || null,
        dsa_status: form.dsa_status || undefined,
      };
      const res = await apiRequest('/conversations', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onSaved(res.conversation);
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
      title={dsaId ? `Add Conversation — ${dsaName}` : 'Add Conversation'}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </div>
        )}

        {!dsaId && (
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              name="conversation_date"
              required
              value={form.conversation_date}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Time <span className="text-red-500">*</span>
            </label>
            <input
              type="time"
              name="conversation_time"
              required
              value={form.conversation_time}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Communication Type
            </label>
            <select
              name="communication_type"
              value={form.communication_type}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {COMMUNICATION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Conversation Summary <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            name="summary"
            required
            value={form.summary}
            onChange={handleChange}
            placeholder="Brief 1-line summary of the discussion"
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Detailed Notes
          </label>
          <textarea
            name="detailed_notes"
            rows={3}
            value={form.detailed_notes}
            onChange={handleChange}
            placeholder="Full context, key points discussed..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Questions Asked by DSA
            </label>
            <textarea
              name="questions_asked"
              rows={2}
              value={form.questions_asked}
              onChange={handleChange}
              placeholder="Commission structure, onboarding process..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Objections or Concerns
            </label>
            <textarea
              name="objections"
              rows={2}
              value={form.objections}
              onChange={handleChange}
              placeholder="Payout timeline, competitor rates..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Interest Level
            </label>
            <select
              name="interest_level"
              value={form.interest_level}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {INTEREST_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Conversation Outcome
            </label>
            <input
              type="text"
              name="outcome"
              value={form.outcome}
              onChange={handleChange}
              placeholder="e.g. Requested demo, Call back"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Follow-up Date (Optional)
            </label>
            <input
              type="date"
              name="follow_up_date"
              value={form.follow_up_date}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Next Action</label>
            <input
              type="text"
              name="next_action"
              value={form.next_action}
              onChange={handleChange}
              placeholder="e.g. Send brochure and schedule demo"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Update DSA Status (Optional)
            </label>
            <select
              name="dsa_status"
              value={form.dsa_status}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Keep current / auto-mark Contacted</option>
              {DSA_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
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
            {saving ? 'Saving...' : 'Save Conversation'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

