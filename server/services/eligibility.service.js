const db = require('../config/db');
const { ACTIVE_CALL_STATUSES, isValidPhoneNumber } = require('../constants');

const DEFAULT_SETTINGS = {
  calling_start_time: '09:00:00',
  calling_end_time: '20:00:00',
  timezone: 'Asia/Kolkata',
  default_max_retries: 3,
  enforce_calling_hours: true,
};

async function getCallingSettings(executor = db) {
  const res = await executor.query('SELECT * FROM calling_settings WHERE id = 1');
  if (res.rows.length === 0) return { ...DEFAULT_SETTINGS };
  return res.rows[0];
}

function getCurrentTimeInZone(timezone, now = new Date()) {
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone || 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    return formatter.format(now); // HH:MM:SS
  } catch {
    return now.toTimeString().slice(0, 8);
  }
}

function isWithinCallingHours(settings, now = new Date()) {
  if (!settings.enforce_calling_hours) return true;
  const current = getCurrentTimeInZone(settings.timezone, now);
  const start = String(settings.calling_start_time).slice(0, 8);
  const end = String(settings.calling_end_time).slice(0, 8);
  if (start <= end) {
    return current >= start && current <= end;
  }
  // Overnight window support if ever configured
  return current >= start || current <= end;
}

function evaluateEligibility(dsa, { hasActiveCall = false, nextFollowupAt = null, settings = DEFAULT_SETTINGS, now = new Date() } = {}) {
  const effectiveDnc = Boolean(dsa.do_not_contact) || dsa.status === 'Do Not Contact';
  if (effectiveDnc) {
    return {
      calling_eligibility: 'Excluded',
      eligibility_reason: 'Do Not Contact is enabled',
      do_not_contact: true,
    };
  }

  if (dsa.status === 'Converted') {
    return {
      calling_eligibility: 'Completed',
      eligibility_reason: 'Lead already converted',
      do_not_contact: false,
    };
  }

  if (dsa.status === 'Not Interested') {
    return {
      calling_eligibility: 'Excluded',
      eligibility_reason: 'Not Interested — requires explicit new consent & reactivation',
      do_not_contact: false,
    };
  }

  if (!isValidPhoneNumber(dsa.mobile_number)) {
    return {
      calling_eligibility: 'Excluded',
      eligibility_reason: 'Invalid or incomplete phone number',
      do_not_contact: false,
    };
  }

  if (dsa.consent_status === 'Revoked') {
    return {
      calling_eligibility: 'Excluded',
      eligibility_reason: 'Calling consent revoked',
      do_not_contact: false,
    };
  }

  if (dsa.consent_status !== 'Granted') {
    return {
      calling_eligibility: 'Temporarily Blocked',
      eligibility_reason: 'Calling permission/consent pending',
      do_not_contact: false,
    };
  }

  if (hasActiveCall) {
    return {
      calling_eligibility: 'In Progress',
      eligibility_reason: 'Active call currently in progress',
      do_not_contact: false,
    };
  }

  const retryCount = Number(dsa.retry_count || 0);
  const maxRetries = Number(dsa.max_retries ?? settings.default_max_retries ?? 3);
  if (retryCount >= maxRetries) {
    return {
      calling_eligibility: 'Temporarily Blocked',
      eligibility_reason: `Retry limit reached (${retryCount}/${maxRetries})`,
      do_not_contact: false,
    };
  }

  const followupDate = nextFollowupAt ? new Date(nextFollowupAt) : null;
  if (followupDate && !Number.isNaN(followupDate.getTime()) && followupDate.getTime() > now.getTime()) {
    return {
      calling_eligibility: 'Scheduled',
      eligibility_reason: 'Follow-up scheduled for future date/time',
      do_not_contact: false,
    };
  }

  if (!isWithinCallingHours(settings, now)) {
    return {
      calling_eligibility: 'Temporarily Blocked',
      eligibility_reason: `Outside permitted calling hours (${String(settings.calling_start_time).slice(0, 5)}–${String(settings.calling_end_time).slice(0, 5)})`,
      do_not_contact: false,
    };
  }

  return {
    calling_eligibility: 'Eligible',
    eligibility_reason: followupDate ? 'Follow-up due now — ready for calling' : 'Ready for calling',
    do_not_contact: false,
  };
}

async function syncDsaEligibility(dsaId, executor = db, now = new Date()) {
  const [dsaRes, followupRes, activeCallRes, settings] = await Promise.all([
    executor.query('SELECT * FROM dsas WHERE id = $1', [dsaId]),
    executor.query(
      `SELECT (followup_date + followup_time)::timestamptz AS next_dt
       FROM followups
       WHERE dsa_id = $1 AND status IN ('Pending', 'Rescheduled')
       ORDER BY followup_date ASC, followup_time ASC, id ASC
       LIMIT 1`,
      [dsaId]
    ),
    executor.query(
      `SELECT EXISTS(
         SELECT 1 FROM calls WHERE dsa_id = $1 AND call_status = ANY($2::text[])
       ) AS active`,
      [dsaId, ACTIVE_CALL_STATUSES]
    ),
    getCallingSettings(executor),
  ]);

  if (dsaRes.rows.length === 0) return null;

  const dsa = dsaRes.rows[0];
  const nextFollowupAt = followupRes.rows[0]?.next_dt || null;
  const hasActiveCall = Boolean(activeCallRes.rows[0]?.active);

  const evalResult = evaluateEligibility(dsa, {
    hasActiveCall,
    nextFollowupAt,
    settings,
    now,
  });

  const updated = await executor.query(
    `UPDATE dsas
     SET next_followup_at = $1,
         do_not_contact = $2,
         calling_eligibility = $3,
         eligibility_reason = $4
     WHERE id = $5
     RETURNING *`,
    [
      nextFollowupAt,
      evalResult.do_not_contact,
      evalResult.calling_eligibility,
      evalResult.eligibility_reason,
      dsaId,
    ]
  );

  return updated.rows[0];
}

async function syncAllEligibilities(executor = db, now = new Date()) {
  const [dsasRes, settings] = await Promise.all([
    executor.query(
      `SELECT
         d.*,
         nf.next_dt AS computed_next_followup_at,
         EXISTS(
           SELECT 1 FROM calls c
           WHERE c.dsa_id = d.id AND c.call_status = ANY($1::text[])
         ) AS has_active_call
       FROM dsas d
       LEFT JOIN LATERAL (
         SELECT (f.followup_date + f.followup_time)::timestamptz AS next_dt
         FROM followups f
         WHERE f.dsa_id = d.id AND f.status IN ('Pending', 'Rescheduled')
         ORDER BY f.followup_date ASC, f.followup_time ASC, f.id ASC
         LIMIT 1
       ) nf ON true`,
      [ACTIVE_CALL_STATUSES]
    ),
    getCallingSettings(executor),
  ]);

  for (const row of dsasRes.rows) {
    const nextFollowupAt = row.computed_next_followup_at || null;
    const evalResult = evaluateEligibility(row, {
      hasActiveCall: Boolean(row.has_active_call),
      nextFollowupAt,
      settings,
      now,
    });

    const prevNext = row.next_followup_at ? new Date(row.next_followup_at).getTime() : null;
    const currNext = nextFollowupAt ? new Date(nextFollowupAt).getTime() : null;

    if (
      row.calling_eligibility !== evalResult.calling_eligibility ||
      row.eligibility_reason !== evalResult.eligibility_reason ||
      Boolean(row.do_not_contact) !== evalResult.do_not_contact ||
      prevNext !== currNext
    ) {
      await executor.query(
        `UPDATE dsas
         SET next_followup_at = $1,
             do_not_contact = $2,
             calling_eligibility = $3,
             eligibility_reason = $4
         WHERE id = $5`,
        [
          nextFollowupAt,
          evalResult.do_not_contact,
          evalResult.calling_eligibility,
          evalResult.eligibility_reason,
          row.id,
        ]
      );
    }
  }
}

module.exports = {
  getCallingSettings,
  isWithinCallingHours,
  evaluateEligibility,
  syncDsaEligibility,
  syncAllEligibilities,
};

