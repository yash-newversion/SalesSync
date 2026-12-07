const STATUS_STYLES = {
  // DSA Statuses
  'New Lead': 'bg-slate-100 text-slate-700 border-slate-200',
  Contacted: 'bg-sky-50 text-sky-700 border-sky-200',
  Interested: 'bg-blue-50 text-blue-700 border-blue-200',
  'Follow-up Required': 'bg-amber-50 text-amber-700 border-amber-200',
  'Demo Scheduled': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Demo Completed': 'bg-violet-50 text-violet-700 border-violet-200',
  Converted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Not Interested': 'bg-rose-50 text-rose-700 border-rose-200',
  'Do Not Contact': 'bg-red-100 text-red-800 border-red-200',

  // Demo & Follow-up Statuses
  Scheduled: 'bg-blue-50 text-blue-700 border-blue-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rescheduled: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  'No-show': 'bg-rose-50 text-rose-700 border-rose-200',

  // Interest levels & Priorities
  High: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Medium: 'bg-blue-50 text-blue-700 border-blue-200',
  Low: 'bg-amber-50 text-amber-700 border-amber-200',

  // Calling Eligibility
  Eligible: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  'Temporarily Blocked': 'bg-amber-50 text-amber-700 border-amber-200',
  Excluded: 'bg-rose-50 text-rose-700 border-rose-200',

  // Consent Statuses
  Granted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Revoked: 'bg-rose-50 text-rose-700 border-rose-200',

  // Call statuses
  queued: 'bg-slate-100 text-slate-700 border-slate-200',
  initiated: 'bg-sky-50 text-sky-700 border-sky-200',
  ringing: 'bg-amber-50 text-amber-700 border-amber-200',
  in_progress: 'bg-blue-50 text-blue-700 border-blue-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
  no_answer: 'bg-amber-50 text-amber-700 border-amber-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${style}`}
    >
      {status || '—'}
    </span>
  );
}

