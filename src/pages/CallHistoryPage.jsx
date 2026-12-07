import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, PhoneCall } from 'lucide-react';
import { apiRequest } from '../api/client';
import { formatDateTime } from '../constants/statuses';
import StatusBadge from '../components/StatusBadge';

export default function CallHistoryPage() {
  const [calls, setCalls] = useState([]);
  const [integration, setIntegration] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [callsRes, statusRes] = await Promise.all([
        apiRequest('/calls'),
        apiRequest('/calls/integration-status'),
      ]);
      setCalls(callsRes.calls || []);
      setIntegration(statusRes);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Call History &amp; AI Integration</h2>
        <p className="text-sm text-slate-500">
          Call logs, recordings, transcripts, and AI post-call summaries linked to DSA profiles.
        </p>
      </div>

      {integration && !integration.dispatchConfigured && (
        <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-start gap-3">
          <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div className="text-sm text-blue-900 space-y-1">
            <div className="font-semibold">
              AI Outbound Calling Engine Not Connected Yet
            </div>
            <p className="text-blue-800">
              Backend endpoints for Node.js, n8n, and Pipecat are ready. Until{' '}
              <code className="px-1 py-0.5 bg-blue-100 rounded text-xs">
                AI_CALL_DISPATCH_URL
              </code>{' '}
              is configured in <code className="px-1 py-0.5 bg-blue-100 rounded text-xs">.env</code>,
              record conversations manually from any DSA profile. See{' '}
              <Link to="/settings" className="underline font-medium">
                Settings
              </Link>{' '}
              for integration endpoints.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading call history...</div>
        ) : calls.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <PhoneCall className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-medium text-slate-700">No AI call records yet</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Once connected to n8n or Pipecat via <code className="bg-slate-100 px-1 rounded">POST /api/webhooks/ai-call</code>,
              call records, recordings, transcripts, and AI summaries will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-medium">DSA</th>
                  <th className="px-4 py-3 font-medium">Provider / Direction</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">AI Summary &amp; Suggestions</th>
                  <th className="px-4 py-3 font-medium">Assets</th>
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {calls.map((cl) => (
                  <tr key={cl.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium">
                      <Link to={`/dsas/${cl.dsa_id}`} className="text-blue-600 hover:underline">
                        {cl.dsa_name}
                      </Link>
                      <div className="text-xs text-slate-500">{cl.mobile_number}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div className="uppercase text-xs font-semibold">{cl.provider}</div>
                      <div className="text-xs text-slate-500">{cl.direction}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={cl.call_status} />
                      {cl.call_outcome && (
                        <div className="text-xs text-slate-500 mt-1">{cl.call_outcome}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700 max-w-xs">
                      <div>{cl.ai_summary || '—'}</div>
                      {cl.ai_suggested_interest && (
                        <div className="text-xs text-slate-500 mt-1">
                          Suggested Interest: <strong>{cl.ai_suggested_interest}</strong>
                        </div>
                      )}
                      {cl.ai_recommended_followup && (
                        <div className="text-xs text-slate-500">
                          Recommended Follow-up: {cl.ai_recommended_followup}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs space-y-1">
                      <div>Recordings: {cl.recordings?.length || 0}</div>
                      <div>Transcripts: {cl.transcripts?.length || 0}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(cl.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

