const DSA_STATUSES = [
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

const CALLING_ELIGIBILITIES = [
  'Eligible',
  'Scheduled',
  'In Progress',
  'Temporarily Blocked',
  'Completed',
  'Excluded',
];

const CONSENT_STATUSES = ['Granted', 'Pending', 'Revoked'];

const PRIORITIES = ['High', 'Medium', 'Low'];

const COMMUNICATION_TYPES = ['Phone Call', 'WhatsApp', 'In-person', 'Other'];

const INTEREST_LEVELS = ['High', 'Medium', 'Low', 'Not Interested'];

const DEMO_STATUSES = ['Scheduled', 'Completed', 'Rescheduled', 'Cancelled', 'No-show'];

const FOLLOWUP_STATUSES = ['Pending', 'Completed', 'Rescheduled', 'Cancelled'];

const ACTIVE_CALL_STATUSES = ['queued', 'initiated', 'ringing', 'in_progress'];

function normalizeMobile(mobile) {
  if (!mobile) return '';
  return String(mobile).trim().replace(/[\s\-().]/g, '');
}

function isValidPhoneNumber(mobile) {
  const normalized = normalizeMobile(mobile);
  const digits = normalized.replace(/^\+/, '');
  if (!/^\d{10,15}$/.test(digits)) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  return true;
}

module.exports = {
  DSA_STATUSES,
  CALLING_ELIGIBILITIES,
  CONSENT_STATUSES,
  PRIORITIES,
  COMMUNICATION_TYPES,
  INTEREST_LEVELS,
  DEMO_STATUSES,
  FOLLOWUP_STATUSES,
  ACTIVE_CALL_STATUSES,
  normalizeMobile,
  isValidPhoneNumber,
};
