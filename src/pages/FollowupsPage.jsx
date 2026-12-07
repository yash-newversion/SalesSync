import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import { FOLLOWUP_STATUSES, formatDate, formatTime } from '../constants/statuses';
import StatusBadge from '../components/StatusBadge';
import FollowupModal from '../components/FollowupModal';

export default function FollowupsPage() {
  const [followups, setFollowups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filter, setFilter] = useState('today');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingFollowup, setEditingFollowup] = useState(null);

  const loadFollowups = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ filter });
      if (statusFilter) params.set('status', statusFilter);
      const res = await apiRequest(`/followups?${params.toString()}`);
      setFollowups(res.followups || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filter, statusFilter]);

  useEffect(() => {
    loadFollowups();
  }, [loadFollowups]);

  async function markCompleted(fu) {
    try {
      await apiRequest(`/followups/${fu.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'Completed' }),
      });
      loadFollowups();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Follow-ups</h2>
          <p className="text-sm text-slate-500">
            Track today&apos;s, upcoming, and overdue DSA follow-ups.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingFollowup(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" /> Add Follow-up
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-lg bg-slate-100 p-1 self-start">
          {[
            { key: 'today', label: "Today's" },
            { key: 'upcoming', label: 'Upcoming' },
            { key: 'overdue', label: 'Overdue' },
            { key: 'completed', label: 'Completed' },
            { key: 'all', label: 'All' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                filter === tab.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Statuses</option>
          {FOLLOWUP_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-medium">DSA Name</th>
                <th className="px-4 py-3 font-medium">Date &amp; Time</th>
                <th className="px-4 py-3 font-medium">Reason</th>
                <th className="px-4 py-3 font-medium">Notes</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading follow-ups...
                  </td>
                </tr>
              ) : followups.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No follow-ups in this view.
                  </td>
                </tr>
              ) : (
                followups.map((fu) => (
                  <tr key={fu.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium">
                      <Link to={`/dsas/${fu.dsa_id}`} className="text-blue-600 hover:underline">
                        {fu.dsa_name}
                      </Link>
                      <div className="text-xs text-slate-500">{fu.mobile_number}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      <div>{formatDate(fu.followup_date)}</div>
                      <div className="text-xs text-slate-500">{formatTime(fu.followup_time)}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-800">{fu.reason}</td>
                    <td className="px-4 py-3 text-slate-600 max-w-[200px] truncate">
                      {fu.notes || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={fu.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFollowup(fu);
                            setModalOpen(true);
                          }}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                          title="Reschedule / Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {fu.status !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => markCompleted(fu)}
                            className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg"
                            title="Mark Completed"
                          >
                            <CheckCircle2 className="w-4 h-4" />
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

      <FollowupModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadFollowups}
        initialData={editingFollowup}
      />
    </div>
  );
}

