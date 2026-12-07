import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, CheckCircle2, XCircle, ExternalLink } from 'lucide-react';
import { apiRequest } from '../api/client';
import { DEMO_STATUSES, formatDate, formatTime } from '../constants/statuses';
import StatusBadge from '../components/StatusBadge';
import DemoModal from '../components/DemoModal';

export default function DemosPage() {
  const [demos, setDemos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filter, setFilter] = useState('upcoming');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDemo, setEditingDemo] = useState(null);

  const loadDemos = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ filter });
      if (statusFilter) params.set('status', statusFilter);
      const res = await apiRequest(`/demos?${params.toString()}`);
      setDemos(res.demos || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filter, statusFilter]);

  useEffect(() => {
    loadDemos();
  }, [loadDemos]);

  async function updateStatus(demo, status) {
    try {
      await apiRequest(`/demos/${demo.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      loadDemos();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Demos</h2>
          <p className="text-sm text-slate-500">
            Schedule product demos, manage reschedules, and capture demo feedback.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingDemo(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" /> Schedule Demo
        </button>
      </div>

      {/* Tabs & Status Filter */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1 self-start">
          {[
            { key: 'upcoming', label: 'Upcoming Demos' },
            { key: 'past', label: 'Past Demos' },
            { key: 'all', label: 'All Demos' },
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
          <option value="">All Demo Statuses</option>
          {DEMO_STATUSES.map((st) => (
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
                <th className="px-4 py-3 font-medium">Contact</th>
                <th className="px-4 py-3 font-medium">Date &amp; Time</th>
                <th className="px-4 py-3 font-medium">Assigned Person</th>
                <th className="px-4 py-3 font-medium">Demo Status</th>
                <th className="px-4 py-3 font-medium">Notes / Feedback</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading demos...
                  </td>
                </tr>
              ) : demos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No demos found for this view.
                  </td>
                </tr>
              ) : (
                demos.map((dm) => (
                  <tr key={dm.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium">
                      <Link to={`/dsas/${dm.dsa_id}`} className="text-blue-600 hover:underline">
                        {dm.dsa_name}
                      </Link>
                      {dm.meeting_link && (
                        <a
                          href={dm.meeting_link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-blue-600 block mt-0.5"
                        >
                          Join Link <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {dm.contact_number}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      <div>{formatDate(dm.demo_date)}</div>
                      <div className="text-xs text-slate-500">{formatTime(dm.demo_time)}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{dm.assigned_person}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={dm.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-[220px]">
                      {dm.feedback ? (
                        <div className="text-xs text-slate-700 truncate" title={dm.feedback}>
                          <strong>Feedback:</strong> {dm.feedback}
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500 truncate">{dm.notes || '—'}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDemo(dm);
                            setModalOpen(true);
                          }}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                          title="Edit / Reschedule / Add Feedback"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {dm.status !== 'Completed' && dm.status !== 'Cancelled' && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateStatus(dm, 'Completed')}
                              className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg"
                              title="Mark Completed"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateStatus(dm, 'Cancelled')}
                              className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                              title="Cancel Demo"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </>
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

      <DemoModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadDemos}
        initialData={editingDemo}
      />
    </div>
  );
}

