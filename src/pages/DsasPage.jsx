import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, Pencil, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  CALLING_ELIGIBILITIES,
  DSA_STATUSES,
  PRIORITIES,
  formatDate,
  formatDateTime,
  formatTime,
} from '../constants/statuses';
import StatusBadge from '../components/StatusBadge';
import DsaFormModal from '../components/DsaFormModal';
import ConfirmDialog from '../components/ConfirmDialog';

export default function DsasPage() {
  const [dsas, setDsas] = useState([]);
  const [locations, setLocations] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [eligibilityFilter, setEligibilityFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDsa, setEditingDsa] = useState(null);
  const [deletingDsa, setDeletingDsa] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadDsas = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
      });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (eligibilityFilter) params.set('calling_eligibility', eligibilityFilter);
      if (priorityFilter) params.set('priority', priorityFilter);
      if (cityFilter) params.set('city', cityFilter);
      if (stateFilter) params.set('state', stateFilter);

      const res = await apiRequest(`/dsas?${params.toString()}`);
      setDsas(res.dsas || []);
      setLocations(res.locations || []);
      setPagination(res.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 });
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, eligibilityFilter, priorityFilter, cityFilter, stateFilter]);

  useEffect(() => {
    loadDsas();
  }, [loadDsas]);

  async function handleDelete() {
    if (!deletingDsa) return;
    setDeleting(true);
    try {
      await apiRequest(`/dsas/${deletingDsa.id}`, { method: 'DELETE' });
      setDeletingDsa(null);
      loadDsas();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  const uniqueCities = Array.from(new Set(locations.map((l) => l.city).filter(Boolean))).sort();
  const uniqueStates = Array.from(new Set(locations.map((l) => l.state).filter(Boolean))).sort();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Central Lead Database (DSAs)</h2>
          <p className="text-sm text-slate-500">
            Manage all multi-city Direct Selling Agents, sales statuses, calling eligibility, and profiles ({pagination.total} total).
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingDsa(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" /> Add New DSA
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, mobile, or business..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={cityFilter}
            onChange={(e) => {
              setCityFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Cities</option>
            {uniqueCities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All States</option>
            {uniqueStates.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Sales Statuses</option>
            {DSA_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={eligibilityFilter}
            onChange={(e) => {
              setEligibilityFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Eligibility</option>
            {CALLING_ELIGIBILITIES.map((el) => (
              <option key={el} value={el}>
                {el}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-medium">Priority:</span>
            <button
              type="button"
              onClick={() => {
                setPriorityFilter('');
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded-md border ${
                priorityFilter === ''
                  ? 'bg-blue-50 text-blue-700 border-blue-200 font-medium'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              All
            </button>
            {PRIORITIES.map((pr) => (
              <button
                key={pr}
                type="button"
                onClick={() => {
                  setPriorityFilter(pr);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-md border ${
                  priorityFilter === pr
                    ? 'bg-blue-50 text-blue-700 border-blue-200 font-medium'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {pr}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      {/* DSA Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-medium">DSA Name</th>
                <th className="px-4 py-3 font-medium">Mobile</th>
                <th className="px-4 py-3 font-medium">Location</th>
                <th className="px-4 py-3 font-medium">Sales Status</th>
                <th className="px-4 py-3 font-medium">Calling Eligibility</th>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium">Last Contacted</th>
                <th className="px-4 py-3 font-medium">Next Follow-up</th>
                <th className="px-4 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    Loading DSAs...
                  </td>
                </tr>
              ) : dsas.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    No DSAs match your filters.
                  </td>
                </tr>
              ) : (
                dsas.map((dsa) => (
                  <tr key={dsa.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link
                        to={`/dsas/${dsa.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {dsa.full_name}
                      </Link>
                      {dsa.business_name && (
                        <div className="text-xs text-slate-500">{dsa.business_name}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {dsa.mobile_number}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {dsa.city}, {dsa.state}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={dsa.status} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={dsa.calling_eligibility} />
                      {dsa.eligibility_reason && (
                        <div
                          className="text-xs text-slate-500 max-w-[180px] truncate mt-0.5"
                          title={dsa.eligibility_reason}
                        >
                          {dsa.eligibility_reason}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={dsa.priority} />
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {dsa.last_contacted_at ? formatDateTime(dsa.last_contacted_at) : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {dsa.next_followup_date ? (
                        <div>
                          <div>{formatDate(dsa.next_followup_date)}</div>
                          <div className="text-xs text-slate-400">
                            {formatTime(dsa.next_followup_time)}
                          </div>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          to={`/dsas/${dsa.id}`}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                          title="View Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDsa(dsa);
                            setModalOpen(true);
                          }}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                          title="Edit DSA"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingDsa(dsa)}
                          className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                          title="Delete DSA"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-sm text-slate-600">
          <div>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} DSAs)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" /> Prev
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <DsaFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadDsas}
        initialData={editingDsa}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingDsa)}
        onClose={() => setDeletingDsa(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete DSA"
        message={`Are you sure you want to permanently delete ${deletingDsa?.full_name}? All linked conversations, demos, follow-ups, and call records will also be removed.`}
        confirmLabel="Delete DSA"
      />
    </div>
  );
}
