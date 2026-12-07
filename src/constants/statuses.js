export const DSA_STATUSES = [
  'New Lead',
  'Contacted',
  'Interested',
  'Follow-up Required',
  'Demo Scheduled',
  'Demo Completed',
  'Converted',
  'Not Interested',
  'Do Not Contact',
];

export const CALLING_ELIGIBILITIES = [
  'Eligible',
  'Scheduled',
  'In Progress',
  'Temporarily Blocked',
  'Completed',
  'Excluded',
];

export const CONSENT_STATUSES = ['Granted', 'Pending', 'Revoked'];

export const PRIORITIES = ['High', 'Medium', 'Low'];

export const COMMUNICATION_TYPES = ['Phone Call', 'WhatsApp', 'In-person', 'Other'];

export const INTEREST_LEVELS = ['High', 'Medium', 'Low', 'Not Interested'];

export const DEMO_STATUSES = ['Scheduled', 'Completed', 'Rescheduled', 'Cancelled', 'No-show'];

export const FOLLOWUP_STATUSES = ['Pending', 'Completed', 'Rescheduled', 'Cancelled'];

export const LEAD_SOURCES = [
  'Manual Entry',
  'Inbound Call',
  'Referral',
  'Website',
  'WhatsApp',
  'Field Visit',
  'Social Media',
  'Other',
];

export function formatDate(value) {
  if (!value) return '—';
  const str = String(value).slice(0, 10);
  const [y, m, d] = str.split('-');
  if (!y || !m || !d) return str;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTime(value) {
  if (!value) return '—';
  const parts = String(value).split(':');
  if (parts.length < 2) return String(value);
  const h = parseInt(parts[0], 10);
  const m = parts[1];
  if (Number.isNaN(h)) return String(value);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${ampm}`;
}

export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function nowTimeHHMM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

