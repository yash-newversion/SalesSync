const db = require('../config/db');
const { ACTIVE_CALL_STATUSES } = require('../constants');
const {
  syncAllEligibilities,
  syncDsaEligibility,
  getCallingSettings,
  isWithinCallingHours,
} = require('../services/eligibility.service');

async function getCallingQueue(req, res, next) {
  try {
    await syncAllEligibilities();

    const {
      city = '',
      state = '',
      status = '',
      priority = '',
      quick_filter = 'ready', // ready | new_leads | followups_due | retry_required | all
      search = '',
    } = req.query;

    const conditions = [];
    const params = [];

    if (quick_filter === 'ready') {
      conditions.push(`d.calling_eligibility = 'Eligible'`);
    } else if (quick_filter === 'new_leads') {
      conditions.push(`d.calling_eligibility = 'Eligible' AND d.status = 'New Lead'`);
    } else if (quick_filter === 'followups_due') {
      conditions.push(
        `d.calling_eligibility = 'Eligible' AND d.next_followup_at IS NOT NULL AND d.next_followup_at <= NOW()`
      );
    } else if (quick_filter === 'retry_required') {
      conditions.push(
        `d.calling_eligibility = 'Eligible' AND d.retry_count > 0 AND d.retry_count < d.max_retries`
      );
    }

    if (city.trim()) {
      params.push(city.trim());
      conditions.push(`LOWER(d.city) = LOWER($${params.length})`);
    }
    if (state.trim()) {
      params.push(state.trim());
      conditions.push(`LOWER(d.state) = LOWER($${params.length})`);
    }
    if (status.trim()) {
      params.push(status.trim());
      conditions.push(`d.status = $${params.length}`);
    }
    if (priority.trim()) {
      params.push(priority.trim());
      conditions.push(`d.priority = $${params.length}`);
    }
    if (search.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(
        `(d.full_name ILIKE $${params.length} OR d.mobile_number ILIKE $${params.length} OR COALESCE(d.business_name, '') ILIKE $${params.length})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const queueQuery = `
      SELECT
        d.*,
        CASE
          WHEN d.next_followup_at IS NOT NULL AND d.next_followup_at <= NOW() THEN 'Follow-up Due'
          WHEN d.status = 'New Lead' THEN 'New Lead'
          WHEN d.retry_count > 0 THEN 'Retry'
          ELSE 'Pipeline'
        END AS queue_bucket,
        nf.reason AS next_followup_reason
      FROM dsas d
      LEFT JOIN LATERAL (
        SELECT f.reason
        FROM followups f
        WHERE f.dsa_id = d.id AND f.status IN ('Pending', 'Rescheduled')
        ORDER BY f.followup_date ASC, f.followup_time ASC, f.id ASC
        LIMIT 1
      ) nf ON true
      ${whereClause}
      ORDER BY
        CASE WHEN d.calling_eligibility = 'Eligible' THEN 0 ELSE 1 END,
        CASE WHEN d.next_followup_at IS NOT NULL AND d.next_followup_at <= NOW() THEN 0 ELSE 1 END,
        CASE WHEN d.status = 'New Lead' THEN 0 ELSE 1 END,
        CASE d.priority WHEN 'High' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END,
        COALESCE(d.last_contacted_at, d.created_at) ASC,
        d.id ASC
      LIMIT 200
    `;

    const summaryQuery = `
      SELECT
        COUNT(*) FILTER (WHERE calling_eligibility = 'Eligible')::int AS ready_count,
        COUNT(*) FILTER (
          WHERE calling_eligibility = 'Eligible'
            AND next_followup_at IS NOT NULL
            AND next_followup_at <= NOW()
        )::int AS followups_due_count,
        COUNT(*) FILTER (
          WHERE calling_eligibility = 'Eligible' AND status = 'New Lead'
        )::int AS new_leads_count,
        COUNT(*) FILTER (
          WHERE calling_eligibility = 'Eligible'
            AND retry_count > 0
            AND retry_count < max_retries
        )::int AS retry_required_count,
        COUNT(*) FILTER (WHERE calling_eligibility = 'Scheduled')::int AS scheduled_count,
        COUNT(*) FILTER (WHERE calling_eligibility = 'Temporarily Blocked')::int AS blocked_count,
        COUNT(*) FILTER (WHERE calling_eligibility = 'Excluded')::int AS excluded_count
      FROM dsas
    `;

    const [queueRes, summaryRes, locationsRes, settings] = await Promise.all([
      db.query(queueQuery, params),
      db.query(summaryQuery),
      db.query('SELECT DISTINCT city, state FROM dsas ORDER BY state ASC, city ASC'),
      getCallingSettings(),
    ]);

    res.json({
      queue: queueRes.rows,
      summary: summaryRes.rows[0],
      locations: locationsRes.rows,
      settings: {
        ...settings,
        within_calling_hours: isWithinCallingHours(settings),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getSettings(req, res, next) {
  try {
    const settings = await getCallingSettings();
    res.json({
      settings: {
        ...settings,
        within_calling_hours: isWithinCallingHours(settings),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const {
      calling_start_time,
      calling_end_time,
      timezone = 'Asia/Kolkata',
      default_max_retries = 3,
      enforce_calling_hours = true,
    } = req.body;

    if (!calling_start_time || !calling_end_time) {
      return res.status(400).json({ error: 'Start time and end time are required.' });
    }

    const retries = Math.max(0, parseInt(default_max_retries, 10) || 0);
    const result = await db.query(
      `UPDATE calling_settings
       SET calling_start_time = $1,
           calling_end_time = $2,
           timezone = $3,
           default_max_retries = $4,
           enforce_calling_hours = $5,
           updated_at = NOW()
       WHERE id = 1
       RETURNING *`,
      [
        calling_start_time,
        calling_end_time,
        String(timezone).trim(),
        retries,
        Boolean(enforce_calling_hours),
      ]
    );

    await syncAllEligibilities();

    const updated = result.rows[0];
    res.json({
      settings: {
        ...updated,
        within_calling_hours: isWithinCallingHours(updated),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function claimLeadForCalling(req, res, next) {
  const client = await db.getClient();
  try {
    await syncAllEligibilities(client);
    const { dsa_id = null, city = '', state = '', priority = '', provider = 'pipecat' } = req.body || {};

    await client.query('BEGIN');

    const conditions = [`d.calling_eligibility = 'Eligible'`];
    const params = [];

    if (dsa_id) {
      params.push(parseInt(dsa_id, 10));
      conditions.push(`d.id = $${params.length}`);
    }
    if (city && String(city).trim()) {
      params.push(String(city).trim());
      conditions.push(`LOWER(d.city) = LOWER($${params.length})`);
    }
    if (state && String(state).trim()) {
      params.push(String(state).trim());
      conditions.push(`LOWER(d.state) = LOWER($${params.length})`);
    }
    if (priority && String(priority).trim()) {
      params.push(String(priority).trim());
      conditions.push(`d.priority = $${params.length}`);
    }

    const selectSql = `
      SELECT d.*
      FROM dsas d
      WHERE ${conditions.join(' AND ')}
        AND NOT EXISTS (
          SELECT 1 FROM calls c
          WHERE c.dsa_id = d.id AND c.call_status = ANY($${params.length + 1}::text[])
        )
      ORDER BY
        CASE WHEN d.next_followup_at IS NOT NULL AND d.next_followup_at <= NOW() THEN 0 ELSE 1 END,
        CASE WHEN d.status = 'New Lead' THEN 0 ELSE 1 END,
        CASE d.priority WHEN 'High' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END,
        COALESCE(d.last_contacted_at, d.created_at) ASC,
        d.id ASC
      LIMIT 1
      FOR UPDATE OF d SKIP LOCKED
    `;

    const leadRes = await client.query(selectSql, [...params, ACTIVE_CALL_STATUSES]);
    if (leadRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        locked: false,
        error: dsa_id
          ? 'Requested lead is not eligible or is already locked for calling.'
          : 'No eligible leads available to lock in the calling queue.',
      });
    }

    const lead = leadRes.rows[0];
    const callRes = await client.query(
      `INSERT INTO calls (dsa_id, initiated_by, direction, provider, call_status, started_at, metadata)
       VALUES ($1, $2, 'outbound', $3, 'queued', NOW(), '{"locked_from_queue": true}'::jsonb)
       RETURNING *`,
      [lead.id, req.user?.id || null, provider]
    );

    const updatedLead = await syncDsaEligibility(lead.id, client);
    await client.query('COMMIT');

    res.status(201).json({
      locked: true,
      lead: updatedLead,
      call: callRes.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

async function releaseLeadLock(req, res, next) {
  const client = await db.getClient();
  try {
    const callId = parseInt(req.params.callId, 10);
    if (!callId) return res.status(400).json({ error: 'Invalid call ID.' });

    await client.query('BEGIN');
    const callRes = await client.query(
      `UPDATE calls
       SET call_status = 'cancelled', ended_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND call_status = 'queued'
       RETURNING *`,
      [callId]
    );
    if (callRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Queued call lock not found.' });
    }

    const updatedLead = await syncDsaEligibility(callRes.rows[0].dsa_id, client);
    await client.query('COMMIT');
    res.json({ released: true, call: callRes.rows[0], lead: updatedLead });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  getCallingQueue,
  getSettings,
  updateSettings,
  claimLeadForCalling,
  releaseLeadLock,
};

