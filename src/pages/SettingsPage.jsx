import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [passErr, setPassErr] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  const [integration, setIntegration] = useState(null);

  const [callingStart, setCallingStart] = useState('09:00');
  const [callingEnd, setCallingEnd] = useState('20:00');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [defaultRetries, setDefaultRetries] = useState(3);
  const [enforceHours, setEnforceHours] = useState(true);
  const [callCfgMsg, setCallCfgMsg] = useState('');
  const [callCfgErr, setCallCfgErr] = useState('');
  const [savingCallCfg, setSavingCallCfg] = useState(false);

  useEffect(() => {
    apiRequest('/calls/integration-status')
      .then(setIntegration)
      .catch(() => setIntegration(null));

    apiRequest('/calling-queue/settings')
      .then((res) => {
        if (res.settings) {
          setCallingStart(String(res.settings.calling_start_time).slice(0, 5));
          setCallingEnd(String(res.settings.calling_end_time).slice(0, 5));
          setTimezone(res.settings.timezone || 'Asia/Kolkata');
          setDefaultRetries(res.settings.default_max_retries ?? 3);
          setEnforceHours(Boolean(res.settings.enforce_calling_hours));
        }
      })
      .catch(() => {});
  }, []);

  async function handleCallingSettingsSave(e) {
    e.preventDefault();
    setSavingCallCfg(true);
    setCallCfgMsg('');
    setCallCfgErr('');
    try {
      await apiRequest('/calling-queue/settings', {
        method: 'PUT',
        body: JSON.stringify({
          calling_start_time: callingStart,
          calling_end_time: callingEnd,
          timezone,
          default_max_retries: Number(defaultRetries),
          enforce_calling_hours: enforceHours,
        }),
      });
      setCallCfgMsg('Calling hours and retry policy updated. Lead eligibilities refreshed.');
    } catch (err) {
      setCallCfgErr(err.message);
    } finally {
      setSavingCallCfg(false);
    }
  }

  async function handleProfileSave(e) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg('');
    setProfileErr('');
    try {
      const res = await apiRequest('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, email }),
      });
      setUser(res.user);
      setProfileMsg('Profile updated successfully.');
    } catch (err) {
      setProfileErr(err.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSave(e) {
    e.preventDefault();
    setSavingPass(true);
    setPassMsg('');
    setPassErr('');
    try {
      const res = await apiRequest('/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPassMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPassErr(err.message);
    } finally {
      setSavingPass(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Settings</h2>
        <p className="text-sm text-slate-500">
          Manage your account profile, password, and AI calling integration endpoints.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Account Profile */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-base font-semibold text-slate-900 mb-4">Account Profile</h3>
          {profileMsg && (
            <div className="mb-3 p-2.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg">
              {profileMsg}
            </div>
          )}
          {profileErr && (
            <div className="mb-3 p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {profileErr}
            </div>
          )}
          <form onSubmit={handleProfileSave} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </section>

        {/* Change Password */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-base font-semibold text-slate-900 mb-4">Change Password</h3>
          {passMsg && (
            <div className="mb-3 p-2.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg">
              {passMsg}
            </div>
          )}
          {passErr && (
            <div className="mb-3 p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {passErr}
            </div>
          )}
          <form onSubmit={handlePasswordSave} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={savingPass}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {savingPass ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </section>
      </div>

      {/* Calling Hours & Retry Policy */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Permitted Calling Hours &amp; Retry Policy
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Controls calling eligibility across the central lead database and Calling Queue.
          </p>
        </div>

        {callCfgMsg && (
          <div className="p-2.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg">
            {callCfgMsg}
          </div>
        )}
        {callCfgErr && (
          <div className="p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
            {callCfgErr}
          </div>
        )}

        <form onSubmit={handleCallingSettingsSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Start Time</label>
              <input
                type="time"
                required
                value={callingStart}
                onChange={(e) => setCallingStart(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">End Time</label>
              <input
                type="time"
                required
                value={callingEnd}
                onChange={(e) => setCallingEnd(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Timezone</label>
              <input
                type="text"
                required
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Default Max Retries
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={defaultRetries}
                onChange={(e) => setDefaultRetries(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={enforceHours}
                onChange={(e) => setEnforceHours(e.target.checked)}
                className="w-4 h-4 text-blue-600 border-slate-300 rounded"
              />
              <span>Enforce permitted calling hours window</span>
            </label>

            <button
              type="submit"
              disabled={savingCallCfg}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {savingCallCfg ? 'Saving...' : 'Save Calling Policy'}
            </button>
          </div>
        </form>
      </section>

      {/* AI Calling Integration Configuration */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            AI Calling Integration Readiness (n8n / Pipecat)
          </h3>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
              integration?.dispatchConfigured
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            {integration?.dispatchConfigured ? 'Dispatch Connected' : 'Pending Voice Engine Setup'}
          </span>
        </div>

        <p className="text-sm text-slate-600">
          The PostgreSQL schema and REST webhook endpoints are ready to receive call logs,
          audio recordings, transcripts, AI summaries, suggested interest levels, and
          recommended follow-ups from Node.js workflows, n8n, or Pipecat voice agents.
        </p>

        <div className="bg-slate-50 rounded-lg border border-slate-200 p-4 space-y-2 text-xs font-mono text-slate-700">
          <div>
            <strong>Initiate Outbound Call:</strong> POST /api/calls/initiate
          </div>
          <div>
            <strong>Post-Call AI Webhook:</strong> POST /api/webhooks/ai-call{' '}
            <span className="text-slate-500">(header: x-webhook-secret)</span>
          </div>
          <div>
            <strong>Attach Call Recording:</strong> POST /api/calls/:id/recording
          </div>
          <div>
            <strong>Attach Call Transcript:</strong> POST /api/calls/:id/transcript
          </div>
        </div>
      </section>
    </div>
  );
}

