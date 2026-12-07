import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  RefreshCw,
  Search,
  Clock,
  PhoneCall,
  Eye,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  DSA_STATUSES,
  PRIORITIES,
  formatDateTime,
} from '../constants/statuses';
import StatusBadge from '../components/StatusBadge';

const QUICK_FILTERS = [
  { key: 'ready', label: 'Ready to Call' },
  { key: 'followups_due', label: 'Follow-ups Due' },
  { key: 'new_leads', label: 'New Leads' },
  { key: 'retry_required', label: 'Retry Required' },
  { key: 'all', label: 'All Leads (Inspect Eligibility)' },
];

export default function CallingQueuePage() {
  const [queue, setQueue] = useState([]);
  const [summary, setSummary] = useState({});
  const [locations, setLocations] = useState([]);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [quickFilter, setQuickFilter] = useState('ready');
  const [cityFilter, setCityFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [search, setSearch] = useState('');
  const [callingId, setCallingId] = useState(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ quick_filter: quickFilter });
      if (cityFilter) params.set('city', cityFilter);
      if (stateFilter) params.set('state', stateFilter);
      if (statusFilter) params.set('status', statusFilter);
      if (priorityFilter) params.set('priority', priorityFilter);
      if (search.trim()) params.set('search', search.trim());

      const res = await apiRequest(`/calling-queue?${params.toString()}`);
      setQueue(res.queue || []);
      setSummary(res.summary || {});
      setLocations(res.locations || []);
      setSettings(res.settings || null);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [quickFilter, cityFilter, stateFilter, statusFilter, priorityFilter, search]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  async function handleInitiateCall(dsa) {
    setCallingId(dsa.id);
    setError('');
    setNotice('');
    try {
      await apiRequest('/calls/initiate', {
        method: 'POST',
        body: JSON.stringify({ dsa_id: dsa.id }),
      });
      setNotice(`Outbound AI call initiated for ${dsa.full_name}.`);
      loadQueue();
    } catch (err) {
      setError(err.message);
    } finally {
      setCallingId(null);
    }
  }

  const uniqueCities = Array.from(new Set(locations.map((l) => l.city).filter(Boolean))).sort();
  const uniqueStates = Array.from(new Set(locations.map((l) => l.state).filter(Boolean))).sort();

  const summaryCards = [
    { label: 'Ready to Call', value: summary.ready_count ?? 0 },
    { label: 'Follow-ups Due', value: summary.followups_due_count ?? 0 },
    { label: 'Eligible New Leads', value: summary.new_leads_count ?? 0 },
    { label: 'Retry Required', value: summary.retry_required_count ?? 0 },
    { label: 'Scheduled (Future)', value: summary.scheduled_count ?? 0 },
    { label: 'Blocked / Excluded', value: (summary.blocked_count ?? 0) + (summary.excluded_count ?? 0) },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Central Calling Queue</h2>
          <p className="text-sm text-slate-500">
            Auto-prioritized leads from the central multi-city database. Priority order: Follow-ups due &rarr; New leads &rarr; High priority &rarr; Oldest uncontacted.
          </p>
        </div>

        <button
          type="button"
          onClick={loadQueue}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh Queue
        </button>
      </div>

      {/* Calling Hours Banner */}
      {settings && (
        <div
          className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-sm ${
            settings.within_calling_hours || !settings.enforce_calling_hours
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              Permitted Calling Hours:{' '}
              <strong>
                {String(settings.calling_start_time).slice(0, 5)} –{' '}
                {String(settings.calling_end_time).slice(0, 5)}
              </strong>{' '}
              ({settings.timezone}) &middot;{' '}
              {!settings.enforce_calling_hours
                ? 'Enforcement paused'
                : settings.within_calling_hours
                ? 'Currently open'
                : 'Currently outside calling hours (calls temporarily blocked)'}
            </span>
          </div>
          <Link to="/settings" className="text-xs font-medium underline">
            Configure Hours
          </Link>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {summaryCards.map((c) => (
          <div key={c.label} className="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5">
            <div className="text-xl font-semibold text-slate-900">{c.value}</div>
            <div className="text-xs text-slate-500 mt-0.5">{c.label}</div>
          </div>
        ))}
      </div>

      {/* Quick Filter Tabs & Manual Filters */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3">
        <div className="inline-flex flex-wrap rounded-lg bg-slate-100 p-1">
          {QUICK_FILTERS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setQuickFilter(tab.key)}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors ${
                quickFilter === tab.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or mobile..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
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
            onChange={(e) => setStateFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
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
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="">All Sales Statuses</option>
            {DSA_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          >
            <option value="">All Priorities</option>
            {PRIORITIES.map((pr) => (
              <option key={pr} value={pr}>
                {pr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Queue Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-medium">#</th>
                <th className="px-4 py-3 font-medium">Lead / Mobile</th>
                <th className="px-4 py-3 font-medium">City / State</th>
                <th className="px-4 py-3 font-medium">Queue Reason</th>
                <th className="px-4 py-3 font-medium">Sales Status</th>
                <th className="px-4 py-3 font-medium">Eligibility</th>
                <th className="px-4 py-3 font-medium">Priority</th>
                <th className="px-4 py-3 font-medium">Retries</th>
                <th className="px-4 py-3 font-medium">Last Contacted</th>
                <th className="px-4 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                    Evaluating calling queue...
                  </td>
                </tr>
              ) : queue.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                    No leads match the selected calling queue filters.
                  </td>
                </tr>
              ) : (
                queue.map((lead, idx) => (
                  <tr key={lead.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-xs text-slate-400 font-medium">{idx + 1}</td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/dsas/${lead.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {lead.full_name}
                      </Link>
                      <div className="text-xs text-slate-500">{lead.mobile_number}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {lead.city}, {lead.state}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex px-2 py-0.5 text-xs font-medium rounded bg-slate-100 text-slate-700">
                        {lead.queue_bucket}
                      </span>
                      {lead.next_followup_at && (
                        <div className="text-xs text-slate-500 mt-0.5">
                          Follow-up: {formatDateTime(lead.next_followup_at)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={lead.status} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={lead.calling_eligibility} />
                      <div className="text-xs text-slate-500 mt-0.5 max-w-[180px] truncate" title={lead.eligibility_reason}>
                        {lead.eligibility_reason}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={lead.priority} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {lead.retry_count ?? 0} / {lead.max_retries ?? 3}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {lead.last_contacted_at ? formatDateTime(lead.last_contacted_at) : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleInitiateCall(lead)}
                          disabled={callingId === lead.id || lead.calling_eligibility !== 'Eligible'}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-40"
                          title={
                            lead.calling_eligibility !== 'Eligible'
                              ? lead.eligibility_reason
                              : 'Initiate AI call'
                          }
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          {callingId === lead.id ? '...' : 'Call'}
                        </button>
                        <Link
                          to={`/dsas/${lead.id}`}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                          title="Open Profile"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

