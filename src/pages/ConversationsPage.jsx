import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  COMMUNICATION_TYPES,
  INTEREST_LEVELS,
  formatDate,
  formatTime,
} from '../constants/statuses';
import StatusBadge from '../components/StatusBadge';
import ConversationModal from '../components/ConversationModal';

export default function ConversationsPage() {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [interestFilter, setInterestFilter] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  const loadConversations = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (typeFilter) params.set('communication_type', typeFilter);
      if (interestFilter) params.set('interest_level', interestFilter);

      const res = await apiRequest(`/conversations?${params.toString()}`);
      setConversations(res.conversations || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, interestFilter]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Conversations</h2>
          <p className="text-sm text-slate-500">
            All recorded DSA discussions across phone calls, WhatsApp, and meetings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" /> Add Conversation
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search DSA name, mobile, or summary..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Communication Types</option>
            {COMMUNICATION_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={interestFilter}
            onChange={(e) => setInterestFilter(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Interest Levels</option>
            {INTEREST_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Loading conversations...
          </div>
        ) : conversations.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            No conversations found.
          </div>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv.id}
              className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    to={`/dsas/${conv.dsa_id}`}
                    className="text-base font-semibold text-blue-600 hover:underline"
                  >
                    {conv.dsa_name}
                  </Link>
                  <span className="text-xs text-slate-500">{conv.mobile_number}</span>
                  <span className="px-2 py-0.5 text-xs bg-slate-100 text-slate-700 rounded-md">
                    {conv.communication_type}
                  </span>
                  {conv.source === 'ai_call' && (
                    <span className="px-2 py-0.5 text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md">
                      AI Call
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">
                    {formatDate(conv.conversation_date)} &middot; {formatTime(conv.conversation_time)}
                  </span>
                  <StatusBadge status={conv.interest_level} />
                </div>
              </div>

              <div className="text-sm font-medium text-slate-900">{conv.summary}</div>

              {conv.detailed_notes && (
                <p className="text-sm text-slate-600">{conv.detailed_notes}</p>
              )}

              <div className="flex flex-wrap gap-4 text-xs text-slate-500 pt-1">
                {conv.outcome && (
                  <span>
                    <strong className="text-slate-700">Outcome:</strong> {conv.outcome}
                  </span>
                )}
                {conv.next_action && (
                  <span>
                    <strong className="text-slate-700">Next Action:</strong> {conv.next_action}
                  </span>
                )}
                {conv.objections && (
                  <span>
                    <strong className="text-amber-800">Objections:</strong> {conv.objections}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <ConversationModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSaved={loadConversations}
      />
    </div>
  );
}

