import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Building2,
  MessageSquare,
  CalendarClock,
  BellRing,
  Pencil,
  Trash2,
  PhoneCall,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  CONSENT_STATUSES,
  DSA_STATUSES,
  PRIORITIES,
  formatDate,
  formatDateTime,
  formatTime,
} from '../constants/statuses';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import DsaFormModal from '../components/DsaFormModal';
import ConversationModal from '../components/ConversationModal';
import DemoModal from '../components/DemoModal';
import FollowupModal from '../components/FollowupModal';
import ConfirmDialog from '../components/ConfirmDialog';

export default function DsaProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [selectedStatus, setSelectedStatus] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  const [showEditDsa, setShowEditDsa] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [showAddConv, setShowAddConv] = useState(false);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [editingDemo, setEditingDemo] = useState(null);
  const [showFollowupModal, setShowFollowupModal] = useState(false);
  const [editingFollowup, setEditingFollowup] = useState(null);

  const [calling, setCalling] = useState(false);

  const [consentInput, setConsentInput] = useState('Pending');
  const [priorityInput, setPriorityInput] = useState('Medium');
  const [dncInput, setDncInput] = useState(false);
  const [savingControls, setSavingControls] = useState(false);

  const [showReactivateModal, setShowReactivateModal] = useState(false);
  const [reactivateStatus, setReactivateStatus] = useState('Contacted');
  const [reactivateConsent, setReactivateConsent] = useState(false);
  const [reactivateNote, setReactivateNote] = useState('');
  const [reactivating, setReactivating] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/dsas/${id}`);
      setProfile(res);
      setSelectedStatus(res.dsa.status);
      setConsentInput(res.dsa.consent_status || 'Pending');
      setPriorityInput(res.dsa.priority || 'Medium');
      setDncInput(Boolean(res.dsa.do_not_contact));
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleStatusSave() {
    if (!profile || selectedStatus === profile.dsa.status) return;
    setSavingStatus(true);
    setNotice('');
    setError('');
    try {
      await apiRequest(`/dsas/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: selectedStatus }),
      });
      setNotice(`Status updated to "${selectedStatus}".`);
      await loadProfile();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingStatus(false);
    }
  }

  async function handleDeleteDsa() {
    setDeleting(true);
    try {
      await apiRequest(`/dsas/${id}`, { method: 'DELETE' });
      navigate('/dsas');
    } catch (err) {
      setError(err.message);
      setDeleting(false);
    }
  }

  async function handleMarkDemoStatus(demo, status) {
    try {
      await apiRequest(`/demos/${demo.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      await loadProfile();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleMarkFollowupStatus(fu, status) {
    try {
      await apiRequest(`/followups/${fu.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      await loadProfile();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleInitiateAiCall() {
    setCalling(true);
    setError('');
    setNotice('');
    try {
      await apiRequest('/calls/initiate', {
        method: 'POST',
        body: JSON.stringify({ dsa_id: Number(id) }),
      });
      setNotice('Outbound AI call initiated.');
      await loadProfile();
    } catch (err) {
      setError(err.message);
    } finally {
      setCalling(false);
    }
  }

  async function handleSaveCallingControls(resetRetries = false) {
    setSavingControls(true);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/dsas/${id}/calling-controls`, {
        method: 'PATCH',
        body: JSON.stringify({
          consent_status: consentInput,
          priority: priorityInput,
          do_not_contact: dncInput,
          reset_retries: resetRetries,
        }),
      });
      setNotice(resetRetries ? 'Retry count reset and calling controls saved.' : 'Calling controls updated.');
      await loadProfile();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingControls(false);
    }
  }

  async function handleReactivateSubmit(e) {
    e.preventDefault();
    setReactivating(true);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/dsas/${id}/reactivate`, {
        method: 'POST',
        body: JSON.stringify({
          new_status: reactivateStatus,
          consent_granted: reactivateConsent,
          note: reactivateNote,
        }),
      });
      setShowReactivateModal(false);
      setReactivateConsent(false);
      setReactivateNote('');
      setNotice('Lead reactivated with explicit new calling permission.');
      await loadProfile();
    } catch (err) {
      setError(err.message);
    } finally {
      setReactivating(false);
    }
  }

  if (loading && !profile) {
    return <div className="p-6 text-sm text-slate-500">Loading DSA profile...</div>;
  }

  if (!profile) {
    return (
      <div className="space-y-4">
        <Link to="/dsas" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to DSAs
        </Link>
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error || 'DSA not found.'}
        </div>
      </div>
    );
  }

  const { dsa, stats, conversations, demos, followups, calls } = profile;

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/dsas"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to DSA List
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-2xl font-semibold text-slate-900">{dsa.full_name}</h2>
            <StatusBadge status={dsa.status} />
            <StatusBadge status={dsa.calling_eligibility} />
            <StatusBadge status={dsa.priority} />
          </div>
          {dsa.eligibility_reason && (
            <div className="text-xs text-slate-500">
              Calling Eligibility: <span className="font-medium text-slate-700">{dsa.calling_eligibility}</span> — {dsa.eligibility_reason}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-4 h-4 text-slate-400" /> {dsa.mobile_number}
            </span>
            {dsa.business_name && (
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-slate-400" /> {dsa.business_name}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-slate-400" /> {dsa.city}, {dsa.state}
            </span>
            {dsa.email && (
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-slate-400" /> {dsa.email}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAddConv(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            <MessageSquare className="w-4 h-4" /> Add Conversation
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingDemo(null);
              setShowDemoModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <CalendarClock className="w-4 h-4" /> Schedule Demo
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingFollowup(null);
              setShowFollowupModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <BellRing className="w-4 h-4" /> Add Follow-up
          </button>
          <button
            type="button"
            onClick={handleInitiateAiCall}
            disabled={calling || dsa.calling_eligibility !== 'Eligible'}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
            title={
              dsa.calling_eligibility !== 'Eligible'
                ? `Not eligible for calling: ${dsa.eligibility_reason}`
                : 'Initiate outbound AI call (requires n8n / Pipecat configured)'
            }
          >
            <PhoneCall className="w-4 h-4" /> {calling ? 'Calling...' : 'AI Call'}
          </button>
          <button
            type="button"
            onClick={() => setShowEditDsa(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <Pencil className="w-4 h-4" /> Edit
          </button>
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50"
          >
            <Trash2 className="w-4 h-4" /> Delete
          </button>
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

      {/* Key Metrics Strip + Manual Status Update */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <div className="text-xs font-medium text-slate-500">Total Conversations</div>
          <div className="text-xl font-semibold text-slate-900 mt-1">
            {stats.total_conversations}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <div className="text-xs font-medium text-slate-500">Last Contacted</div>
          <div className="text-sm font-medium text-slate-900 mt-1">
            {stats.last_contacted_at ? formatDateTime(stats.last_contacted_at) : 'Not contacted yet'}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <div className="text-xs font-medium text-slate-500">Upcoming Follow-up</div>
          <div className="text-sm font-medium text-slate-900 mt-1">
            {stats.upcoming_followup
              ? `${formatDate(stats.upcoming_followup.followup_date)} at ${formatTime(
                  stats.upcoming_followup.followup_time
                )}`
              : 'None scheduled'}
          </div>
          {stats.upcoming_followup && (
            <div className="text-xs text-slate-500 truncate mt-0.5">
              {stats.upcoming_followup.reason}
            </div>
          )}
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <div className="text-xs font-medium text-slate-500 mb-1.5">Update Sales Status</div>
          <div className="flex items-center gap-2">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="flex-1 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {DSA_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleStatusSave}
              disabled={savingStatus || selectedStatus === dsa.status}
              className="px-3 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-40"
            >
              {savingStatus ? '...' : 'Save'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Conversation Timeline */}
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Conversation History</h3>
                <p className="text-xs text-slate-500">
                  Chronological log (newest first) of calls, WhatsApp messages, and meetings.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddConv(true)}
                className="px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100"
              >
                + Record Conversation
              </button>
            </div>

            {conversations.length === 0 ? (
              <div className="p-6 text-center bg-slate-50 rounded-lg border border-dashed border-slate-200 text-sm text-slate-500">
                No conversations recorded for {dsa.full_name} yet.
              </div>
            ) : (
              <div className="space-y-4">
                {conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {formatDate(conv.conversation_date)} &middot;{' '}
                          {formatTime(conv.conversation_time)}
                        </span>
                        <span className="px-2 py-0.5 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700">
                          {conv.communication_type}
                        </span>
                        {conv.source === 'ai_call' && (
                          <span className="px-2 py-0.5 text-xs font-medium bg-indigo-50 border border-indigo-200 rounded-md text-indigo-700">
                            AI Call
                          </span>
                        )}
                      </div>
                      <StatusBadge status={conv.interest_level} />
                    </div>

                    <div className="text-sm font-medium text-slate-900">{conv.summary}</div>

                    {conv.detailed_notes && (
                      <p className="text-sm text-slate-600 whitespace-pre-line">
                        {conv.detailed_notes}
                      </p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {conv.questions_asked && (
                        <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                          <span className="font-semibold text-slate-700 block mb-0.5">
                            Questions Asked
                          </span>
                          <span className="text-slate-600">{conv.questions_asked}</span>
                        </div>
                      )}
                      {conv.objections && (
                        <div className="p-2.5 bg-amber-50/60 rounded-lg border border-amber-200">
                          <span className="font-semibold text-amber-900 block mb-0.5">
                            Objections / Concerns
                          </span>
                          <span className="text-amber-800">{conv.objections}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-500">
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
                      {conv.follow_up_date && (
                        <span>
                          <strong className="text-slate-700">Follow-up Date:</strong>{' '}
                          {formatDate(conv.follow_up_date)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* AI Call Records & Transcripts (Future Integration Ready) */}
          {calls.length > 0 && (
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
              <h3 className="text-base font-semibold text-slate-900 mb-3">
                Call Records, Recordings &amp; Transcripts
              </h3>
              <div className="space-y-3">
                {calls.map((cl) => (
                  <div key={cl.id} className="p-4 rounded-lg border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-900">
                        {cl.provider.toUpperCase()} ({cl.direction}) &middot;{' '}
                        {formatDateTime(cl.created_at)}
                      </span>
                      <StatusBadge status={cl.call_status} />
                    </div>
                    {cl.ai_summary && (
                      <p className="text-sm text-slate-700">
                        <strong>AI Summary:</strong> {cl.ai_summary}
                      </p>
                    )}
                    {cl.ai_recommended_followup && (
                      <p className="text-xs text-slate-600">
                        <strong>Recommended Follow-up:</strong> {cl.ai_recommended_followup}
                      </p>
                    )}
                    {cl.recordings?.length > 0 && (
                      <div className="space-y-1">
                        {cl.recordings.map((rec) => (
                          <div key={rec.id} className="text-xs">
                            Recording:{' '}
                            <a
                              href={rec.recording_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-600 hover:underline"
                            >
                              {rec.recording_url}
                            </a>
                          </div>
                        ))}
                      </div>
                    )}
                    {cl.transcripts?.length > 0 && (
                      <div className="p-3 bg-slate-50 rounded border border-slate-200 text-xs text-slate-700 whitespace-pre-line">
                        {cl.transcripts[0].transcript_text}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Profile Info, Objections, Demos, Follow-ups */}
        <div className="space-y-6">
          {/* Profile Details */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">DSA Details</h3>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Sales Status</dt>
                <dd><StatusBadge status={dsa.status} /></dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Calling Eligibility</dt>
                <dd><StatusBadge status={dsa.calling_eligibility} /></dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Category</dt>
                <dd className="text-slate-900 font-medium text-right">
                  {dsa.dsa_category || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Lead Source</dt>
                <dd className="text-slate-900 font-medium text-right">
                  {dsa.source_of_lead || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Added On</dt>
                <dd className="text-slate-900 text-right">{formatDate(dsa.created_at)}</dd>
              </div>
            </dl>
            {dsa.additional_notes && (
              <div className="pt-2 border-t border-slate-100">
                <div className="text-xs font-medium text-slate-500 mb-1">Additional Notes</div>
                <p className="text-sm text-slate-700 whitespace-pre-line">{dsa.additional_notes}</p>
              </div>
            )}
          </section>

          {/* Calling Controls & Eligibility */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Calling Controls</h3>
              <StatusBadge status={dsa.calling_eligibility} />
            </div>
            <p className="text-xs text-slate-500">
              {dsa.eligibility_reason || 'Evaluated automatically from consent, DNC, follow-up schedule, retries, and calling hours.'}
            </p>

            {dsa.status === 'Not Interested' && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 space-y-2">
                <div className="text-xs text-rose-800">
                  Not Interested leads are excluded from AI calling unless reactivated with explicit new permission.
                </div>
                <button
                  type="button"
                  onClick={() => setShowReactivateModal(true)}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                >
                  Reactivate with New Consent
                </button>
              </div>
            )}

            <div className="space-y-2.5 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Calling Permission / Consent
                </label>
                <select
                  value={consentInput}
                  onChange={(e) => setConsentInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  {CONSENT_STATUSES.map((cs) => (
                    <option key={cs} value={cs}>
                      {cs}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Priority</label>
                <select
                  value={priorityInput}
                  onChange={(e) => setPriorityInput(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  {PRIORITIES.map((pr) => (
                    <option key={pr} value={pr}>
                      {pr}
                    </option>
                  ))}
                </select>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={dncInput}
                  onChange={(e) => setDncInput(e.target.checked)}
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded"
                />
                <span>Do Not Contact (Exclude from all calling)</span>
              </label>

              <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                <span>
                  Retries: <strong>{dsa.retry_count ?? 0}</strong> / {dsa.max_retries ?? 3}
                </span>
                {(dsa.retry_count ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => handleSaveCallingControls(true)}
                    disabled={savingControls}
                    className="text-blue-600 hover:underline font-medium"
                  >
                    Reset Retries
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleSaveCallingControls(false)}
                disabled={savingControls}
                className="w-full py-1.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {savingControls ? 'Saving...' : 'Save Calling Controls'}
              </button>
            </div>
          </section>

          {/* Previous Objections */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Previous Objections</h3>
            {stats.previous_objections.length === 0 ? (
              <p className="text-sm text-slate-500">No objections logged yet.</p>
            ) : (
              <ul className="space-y-2">
                {stats.previous_objections.map((obj) => (
                  <li
                    key={obj.id}
                    className="p-2.5 text-xs bg-amber-50/60 border border-amber-200 rounded-lg text-amber-900"
                  >
                    <span className="font-semibold block">{formatDate(obj.date)}</span>
                    {obj.objections}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Demo Bookings */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Demo Bookings</h3>
              <button
                type="button"
                onClick={() => {
                  setEditingDemo(null);
                  setShowDemoModal(true);
                }}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                + Schedule
              </button>
            </div>
            {demos.length === 0 ? (
              <p className="text-sm text-slate-500">No demos booked yet.</p>
            ) : (
              <div className="space-y-3">
                {demos.map((dm) => (
                  <div
                    key={dm.id}
                    className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900">
                        {formatDate(dm.demo_date)} &middot; {formatTime(dm.demo_time)}
                      </span>
                      <StatusBadge status={dm.status} />
                    </div>
                    <div className="text-xs text-slate-600">Assigned: {dm.assigned_person}</div>
                    {dm.meeting_link && (
                      <a
                        href={dm.meeting_link}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-blue-600 hover:underline block truncate"
                      >
                        {dm.meeting_link}
                      </a>
                    )}
                    {dm.feedback && (
                      <div className="text-xs text-slate-700 bg-white p-2 rounded border border-slate-200">
                        <strong>Feedback:</strong> {dm.feedback}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDemo(dm);
                          setShowDemoModal(true);
                        }}
                        className="text-xs font-medium text-blue-600 hover:underline"
                      >
                        Edit / Reschedule
                      </button>
                      {dm.status !== 'Completed' && dm.status !== 'Cancelled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleMarkDemoStatus(dm, 'Completed')}
                            className="text-xs font-medium text-emerald-600 hover:underline"
                          >
                            Mark Completed
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMarkDemoStatus(dm, 'Cancelled')}
                            className="text-xs font-medium text-rose-600 hover:underline"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Follow-ups */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Follow-ups</h3>
              <button
                type="button"
                onClick={() => {
                  setEditingFollowup(null);
                  setShowFollowupModal(true);
                }}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                + Add
              </button>
            </div>
            {followups.length === 0 ? (
              <p className="text-sm text-slate-500">No follow-ups scheduled.</p>
            ) : (
              <div className="space-y-3">
                {followups.map((fu) => (
                  <div
                    key={fu.id}
                    className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900">
                        {formatDate(fu.followup_date)} &middot; {formatTime(fu.followup_time)}
                      </span>
                      <StatusBadge status={fu.status} />
                    </div>
                    <div className="text-xs text-slate-700 font-medium">{fu.reason}</div>
                    {fu.notes && <div className="text-xs text-slate-500">{fu.notes}</div>}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFollowup(fu);
                          setShowFollowupModal(true);
                        }}
                        className="text-xs font-medium text-blue-600 hover:underline"
                      >
                        Reschedule / Edit
                      </button>
                      {fu.status !== 'Completed' && (
                        <button
                          type="button"
                          onClick={() => handleMarkFollowupStatus(fu, 'Completed')}
                          className="text-xs font-medium text-emerald-600 hover:underline"
                        >
                          Mark Completed
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Modals */}
      <DsaFormModal
        isOpen={showEditDsa}
        onClose={() => setShowEditDsa(false)}
        onSaved={loadProfile}
        initialData={dsa}
      />

      <ConversationModal
        isOpen={showAddConv}
        onClose={() => setShowAddConv(false)}
        onSaved={loadProfile}
        dsaId={dsa.id}
        dsaName={dsa.full_name}
        currentStatus={dsa.status}
      />

      <DemoModal
        isOpen={showDemoModal}
        onClose={() => setShowDemoModal(false)}
        onSaved={loadProfile}
        dsaId={dsa.id}
        dsaName={dsa.full_name}
        initialData={editingDemo}
      />

      <FollowupModal
        isOpen={showFollowupModal}
        onClose={() => setShowFollowupModal(false)}
        onSaved={loadProfile}
        dsaId={dsa.id}
        dsaName={dsa.full_name}
        initialData={editingFollowup}
      />

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteDsa}
        loading={deleting}
        title="Delete DSA"
        message={`Are you sure you want to permanently delete ${dsa.full_name}?`}
        confirmLabel="Delete DSA"
      />

      <Modal
        isOpen={showReactivateModal}
        onClose={() => setShowReactivateModal(false)}
        title={`Reactivate Lead — ${dsa.full_name}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleReactivateSubmit} className="space-y-4">
          <p className="text-xs text-slate-600">
            Not Interested leads can only be called again after obtaining explicit new calling permission.
          </p>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              New Sales Status
            </label>
            <select
              value={reactivateStatus}
              onChange={(e) => setReactivateStatus(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              {DSA_STATUSES.filter((s) => s !== 'Not Interested' && s !== 'Do Not Contact').map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-start gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              required
              checked={reactivateConsent}
              onChange={(e) => setReactivateConsent(e.target.checked)}
              className="w-4 h-4 mt-0.5 text-blue-600 border-slate-300 rounded"
            />
            <span>
              I confirm this DSA has explicitly provided new valid calling permission.
            </span>
          </label>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Reason / Permission Note
            </label>
            <textarea
              rows={2}
              value={reactivateNote}
              onChange={(e) => setReactivateNote(e.target.value)}
              placeholder="e.g. DSA requested callback via WhatsApp on Dec 7"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowReactivateModal(false)}
              className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={reactivating || !reactivateConsent}
              className="px-4 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {reactivating ? 'Reactivating...' : 'Confirm Reactivation'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

