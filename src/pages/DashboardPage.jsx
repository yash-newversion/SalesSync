import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Sparkles,
  MessageSquare,
  CalendarClock,
  BellRing,
  CheckCircle2,
  XCircle,
  Plus,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import StatusBadge from '../components/StatusBadge';
import DsaFormModal from '../components/DsaFormModal';
import ConversationModal from '../components/ConversationModal';
import DemoModal from '../components/DemoModal';
import FollowupModal from '../components/FollowupModal';
import { formatDate, formatTime } from '../constants/statuses';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [followupTab, setFollowupTab] = useState('today');

  const [showAddDsa, setShowAddDsa] = useState(false);
  const [showAddConv, setShowAddConv] = useState(false);
  const [showAddDemo, setShowAddDemo] = useState(false);
  const [showAddFollowup, setShowAddFollowup] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiRequest('/dashboard');
      setData(res);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const summary = data?.summary || {};
  const cards = [
    { label: 'Total DSAs', value: summary.total_dsas ?? 0, icon: Users, color: 'text-blue-600 bg-blue-50' },
    { label: 'Interested DSAs', value: summary.interested_dsas ?? 0, icon: Sparkles, color: 'text-sky-600 bg-sky-50' },
    { label: 'Conversations Completed', value: summary.conversations_completed ?? 0, icon: MessageSquare, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Demos Scheduled', value: summary.demos_scheduled ?? 0, icon: CalendarClock, color: 'text-violet-600 bg-violet-50' },
    { label: 'Follow-ups Pending', value: summary.followups_pending ?? 0, icon: BellRing, color: 'text-amber-600 bg-amber-50' },
    { label: 'Converted DSAs', value: summary.converted_dsas ?? 0, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Not Interested', value: summary.not_interested ?? 0, icon: XCircle, color: 'text-rose-600 bg-rose-50' },
  ];

  const followupsToShow =
    followupTab === 'today' ? data?.todaysFollowups || [] : data?.pendingFollowups || [];

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Sales Dashboard</h2>
          <p className="text-sm text-slate-500">
            Overview of DSAs, conversations, demos, and pending follow-ups.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAddDsa(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Add New DSA
          </button>
          <button
            type="button"
            onClick={() => setShowAddConv(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <MessageSquare className="w-4 h-4" /> Add Conversation
          </button>
          <button
            type="button"
            onClick={() => setShowAddDemo(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <CalendarClock className="w-4 h-4" /> Schedule Demo
          </button>
          <button
            type="button"
            onClick={() => setShowAddFollowup(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <BellRing className="w-4 h-4" /> Add Follow-up
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`p-2 rounded-lg ${card.color}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div>
                <div className="text-2xl font-semibold text-slate-900">
                  {loading ? '—' : card.value}
                </div>
                <div className="text-xs font-medium text-slate-500 mt-0.5">{card.label}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main 2-column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent DSA Activity */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Recent DSA Activity</h3>
            <Link to="/dsas" className="text-xs font-medium text-blue-600 hover:underline">
              View all DSAs
            </Link>
          </div>
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-6 text-sm text-slate-500">Loading...</div>
            ) : (data?.recentActivity || []).length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                No DSAs added yet. Click &ldquo;Add New DSA&rdquo; to get started.
              </div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">DSA</th>
                    <th className="px-4 py-2.5 font-medium">Last Conversation</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Next Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentActivity.map((item) => (
                    <tr key={item.dsa_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium">
                        <Link
                          to={`/dsas/${item.dsa_id}`}
                          className="text-blue-600 hover:underline"
                        >
                          {item.dsa_name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div className="text-xs text-slate-400">
                          {item.last_conversation_date ? formatDate(item.last_conversation_date) : 'No conversations'}
                        </div>
                        <div className="truncate max-w-[180px]">
                          {item.last_conversation_summary || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.current_status} />
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-[160px] truncate">
                        {item.next_action || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Upcoming Demos */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Upcoming Demos</h3>
            <Link to="/demos" className="text-xs font-medium text-blue-600 hover:underline">
              Manage demos
            </Link>
          </div>
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-6 text-sm text-slate-500">Loading...</div>
            ) : (data?.upcomingDemos || []).length === 0 ? (
              <div className="p-6 text-sm text-slate-500">No upcoming demos scheduled.</div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">DSA Name</th>
                    <th className="px-4 py-2.5 font-medium">Date &amp; Time</th>
                    <th className="px-4 py-2.5 font-medium">Contact</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.upcomingDemos.map((dm) => (
                    <tr key={dm.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium">
                        <Link to={`/dsas/${dm.dsa_id}`} className="text-blue-600 hover:underline">
                          {dm.dsa_name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        <div>{formatDate(dm.demo_date)}</div>
                        <div className="text-xs text-slate-500">{formatTime(dm.demo_time)}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{dm.contact_number}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={dm.demo_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Today's & Pending Follow-ups */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <h3 className="text-base font-semibold text-slate-900">
                {followupTab === 'today' ? "Today's Follow-ups" : 'All Pending Follow-ups'}
              </h3>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setFollowupTab('today')}
                  className={`px-2 py-1 rounded-md font-medium ${
                    followupTab === 'today' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Today ({data?.todaysFollowups?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setFollowupTab('pending')}
                  className={`px-2 py-1 rounded-md font-medium ${
                    followupTab === 'pending' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  All Pending ({data?.pendingFollowups?.length || 0})
                </button>
              </div>
            </div>
            <Link to="/followups" className="text-xs font-medium text-blue-600 hover:underline">
              Manage
            </Link>
          </div>
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-6 text-sm text-slate-500">Loading...</div>
            ) : followupsToShow.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                {followupTab === 'today'
                  ? 'No follow-ups scheduled for today.'
                  : 'No pending follow-ups.'}
              </div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">DSA Name</th>
                    <th className="px-4 py-2.5 font-medium">Date &amp; Time</th>
                    <th className="px-4 py-2.5 font-medium">Reason</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {followupsToShow.map((fu) => (
                    <tr key={fu.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium">
                        <Link to={`/dsas/${fu.dsa_id}`} className="text-blue-600 hover:underline">
                          {fu.dsa_name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        <div>{formatDate(fu.followup_date)}</div>
                        <div className="text-xs text-slate-500">{formatTime(fu.followup_time)}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-[180px] truncate">
                        {fu.reason}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={fu.followup_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Recent Conversations */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">Recent Conversations</h3>
            <Link to="/conversations" className="text-xs font-medium text-blue-600 hover:underline">
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-6 text-sm text-slate-500">Loading...</div>
            ) : (data?.recentConversations || []).length === 0 ? (
              <div className="p-6 text-sm text-slate-500">No conversations recorded yet.</div>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">DSA Name</th>
                    <th className="px-4 py-2.5 font-medium">Date</th>
                    <th className="px-4 py-2.5 font-medium">Outcome</th>
                    <th className="px-4 py-2.5 font-medium">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentConversations.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium">
                        <Link to={`/dsas/${c.dsa_id}`} className="text-blue-600 hover:underline">
                          {c.dsa_name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {formatDate(c.conversation_date)}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {c.outcome || c.interest_level}
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-[200px] truncate">
                        {c.summary}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>

      {/* Quick Action Modals */}
      <DsaFormModal
        isOpen={showAddDsa}
        onClose={() => setShowAddDsa(false)}
        onSaved={loadDashboard}
      />
      <ConversationModal
        isOpen={showAddConv}
        onClose={() => setShowAddConv(false)}
        onSaved={loadDashboard}
      />
      <DemoModal
        isOpen={showAddDemo}
        onClose={() => setShowAddDemo(false)}
        onSaved={loadDashboard}
      />
      <FollowupModal
        isOpen={showAddFollowup}
        onClose={() => setShowAddFollowup(false)}
        onSaved={loadDashboard}
      />
    </div>
  );
}

