const db = require('../config/db');
const {
  DSA_STATUSES,
  CALLING_ELIGIBILITIES,
  CONSENT_STATUSES,
  PRIORITIES,
  normalizeMobile,
} = require('../constants');
const {
  syncDsaEligibility,
  syncAllEligibilities,
  getCallingSettings,
} = require('../services/eligibility.service');

async function listDsas(req, res, next) {
  try {
    await syncAllEligibilities();

    const {
      search = '',
      status = '',
      calling_eligibility = '',
      priority = '',
      city = '',
      state = '',
      location = '',
      page = 1,
      limit = 10,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const conditions = [];
    const params = [];

    if (search.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(
        `(d.full_name ILIKE $${params.length} OR d.mobile_number ILIKE $${params.length} OR COALESCE(d.business_name, '') ILIKE $${params.length})`
      );
    }

    if (status.trim()) {
      params.push(status.trim());
      conditions.push(`d.status = $${params.length}`);
    }

    if (calling_eligibility.trim()) {
      params.push(calling_eligibility.trim());
      conditions.push(`d.calling_eligibility = $${params.length}`);
    }

    if (priority.trim()) {
      params.push(priority.trim());
      conditions.push(`d.priority = $${params.length}`);
    }

    if (city.trim()) {
      params.push(city.trim());
      conditions.push(`LOWER(d.city) = LOWER($${params.length})`);
    }

    if (state.trim()) {
      params.push(state.trim());
      conditions.push(`LOWER(d.state) = LOWER($${params.length})`);
    }

    if (location.trim()) {
      params.push(`%${location.trim()}%`);
      conditions.push(`(d.city ILIKE $${params.length} OR d.state ILIKE $${params.length})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `SELECT COUNT(*)::int AS total FROM dsas d ${whereClause}`;
    const countRes = await db.query(countQuery, params);
    const total = countRes.rows[0].total;

    const dataParams = [...params, limitNum, offset];
    const dataQuery = `
      SELECT
        d.*,
        nf.id AS next_followup_id,
        nf.followup_date AS next_followup_date,
        nf.followup_time AS next_followup_time,
        nf.reason AS next_followup_reason,
        (SELECT COUNT(*)::int FROM conversations c WHERE c.dsa_id = d.id) AS total_conversations
      FROM dsas d
      LEFT JOIN LATERAL (
        SELECT f.id, f.followup_date, f.followup_time, f.reason
        FROM followups f
        WHERE f.dsa_id = d.id AND f.status IN ('Pending', 'Rescheduled')
        ORDER BY f.followup_date ASC, f.followup_time ASC, f.id ASC
        LIMIT 1
      ) nf ON true
      ${whereClause}
      ORDER BY d.created_at DESC, d.id DESC
      LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `;

    const [rowsRes, locationsRes] = await Promise.all([
      db.query(dataQuery, dataParams),
      db.query(`
        SELECT DISTINCT city, state
        FROM dsas
        ORDER BY state ASC, city ASC
      `),
    ]);

    res.json({
      dsas: rowsRes.rows,
      locations: locationsRes.rows,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getDsaById(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) {
      return res.status(400).json({ error: 'Invalid DSA ID.' });
    }

    const dsa = await syncDsaEligibility(id);
    if (!dsa) {
      return res.status(404).json({ error: 'DSA not found.' });
    }

    const [conversationsRes, demosRes, followupsRes, callsRes] = await Promise.all([
      db.query(
        `SELECT c.*, u.name AS created_by_name
         FROM conversations c
         LEFT JOIN users u ON u.id = c.created_by
         WHERE c.dsa_id = $1
         ORDER BY c.conversation_date DESC, c.conversation_time DESC, c.id DESC`,
        [id]
      ),
      db.query(
        `SELECT *
         FROM demos
         WHERE dsa_id = $1
         ORDER BY demo_date DESC, demo_time DESC, id DESC`,
        [id]
      ),
      db.query(
        `SELECT *
         FROM followups
         WHERE dsa_id = $1
         ORDER BY
           CASE WHEN status IN ('Pending', 'Rescheduled') THEN 0 ELSE 1 END,
           followup_date ASC,
           followup_time ASC,
           id DESC`,
        [id]
      ),
      db.query(
        `SELECT
           cl.*,
           COALESCE(
             (SELECT json_agg(cr ORDER BY cr.created_at DESC) FROM call_recordings cr WHERE cr.call_id = cl.id),
             '[]'::json
           ) AS recordings,
           COALESCE(
             (SELECT json_agg(ct ORDER BY ct.created_at DESC) FROM call_transcripts ct WHERE ct.call_id = cl.id),
             '[]'::json
           ) AS transcripts
         FROM calls cl
         WHERE cl.dsa_id = $1
         ORDER BY cl.created_at DESC`,
        [id]
      ),
    ]);

    const conversations = conversationsRes.rows;
    const demos = demosRes.rows;
    const followups = followupsRes.rows;
    const upcomingFollowup =
      followups.find((f) => f.status === 'Pending' || f.status === 'Rescheduled') || null;
    const latestDemo = demos[0] || null;

    res.json({
      dsa,
      stats: {
        total_conversations: conversations.length,
        last_contacted_at: dsa.last_contacted_at,
        upcoming_followup: upcomingFollowup,
        latest_demo: latestDemo,
        previous_objections: conversations
          .filter((c) => c.objections && c.objections.trim())
          .map((c) => ({
            id: c.id,
            date: c.conversation_date,
            objections: c.objections,
          })),
      },
      conversations,
      demos,
      followups,
      calls: callsRes.rows,
    });
  } catch (err) {
    next(err);
  }
}

async function createDsa(req, res, next) {
  try {
    const {
      full_name,
      mobile_number,
      business_name,
      city,
      state,
      email,
      dsa_category,
      source_of_lead,
      additional_notes,
      status = 'New Lead',
      consent_status = 'Pending',
      do_not_contact = false,
      priority = 'Medium',
      max_retries,
    } = req.body;

    if (!full_name || !mobile_number || !city || !state) {
      return res.status(400).json({
        error: 'Full name, mobile number, city, and state are required.',
      });
    }

    if (!DSA_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid DSA sales status.' });
    }
    if (!CONSENT_STATUSES.includes(consent_status)) {
      return res.status(400).json({ error: 'Invalid consent status.' });
    }
    if (!PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: 'Invalid priority.' });
    }

    const normalizedMobile = normalizeMobile(mobile_number);
    if (!normalizedMobile || normalizedMobile.length < 7) {
      return res.status(400).json({ error: 'Please provide a valid mobile number.' });
    }

    const existing = await db.query(
      'SELECT id, full_name FROM dsas WHERE mobile_number = $1',
      [normalizedMobile]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({
        error: `A DSA with mobile number ${normalizedMobile} already exists (${existing.rows[0].full_name}).`,
      });
    }

    const settings = await getCallingSettings();
    const resolvedMaxRetries =
      max_retries !== undefined && max_retries !== null
        ? Math.max(0, parseInt(max_retries, 10) || 0)
        : settings.default_max_retries;
    const effectiveDnc = Boolean(do_not_contact) || status === 'Do Not Contact';

    const result = await db.query(
      `INSERT INTO dsas (
        full_name, mobile_number, business_name, city, state,
        email, dsa_category, source_of_lead, additional_notes, status,
        consent_status, consent_updated_at, do_not_contact, priority, max_retries, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING id`,
      [
        String(full_name).trim(),
        normalizedMobile,
        business_name ? String(business_name).trim() : null,
        String(city).trim(),
        String(state).trim(),
        email ? String(email).trim() : null,
        dsa_category ? String(dsa_category).trim() : null,
        source_of_lead ? String(source_of_lead).trim() : 'Manual Entry',
        additional_notes ? String(additional_notes).trim() : null,
        status,
        consent_status,
        consent_status !== 'Pending' ? new Date() : null,
        effectiveDnc,
        priority,
        resolvedMaxRetries,
        req.user?.id || null,
      ]
    );

    const dsa = await syncDsaEligibility(result.rows[0].id);
    res.status(201).json({ dsa });
  } catch (err) {
    next(err);
  }
}

async function updateDsa(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ error: 'Invalid DSA ID.' });

    const existingRes = await db.query('SELECT * FROM dsas WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'DSA not found.' });
    }
    const current = existingRes.rows[0];

    const {
      full_name = current.full_name,
      mobile_number = current.mobile_number,
      business_name = current.business_name,
      city = current.city,
      state = current.state,
      email = current.email,
      dsa_category = current.dsa_category,
      source_of_lead = current.source_of_lead,
      additional_notes = current.additional_notes,
      status = current.status,
      consent_status = current.consent_status,
      do_not_contact = current.do_not_contact,
      priority = current.priority,
      max_retries = current.max_retries,
    } = req.body;

    if (!full_name || !mobile_number || !city || !state) {
      return res.status(400).json({
        error: 'Full name, mobile number, city, and state are required.',
      });
    }
    if (!DSA_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid DSA sales status.' });
    }
    if (!CONSENT_STATUSES.includes(consent_status)) {
      return res.status(400).json({ error: 'Invalid consent status.' });
    }
    if (!PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: 'Invalid priority.' });
    }

    const normalizedMobile = normalizeMobile(mobile_number);
    const duplicate = await db.query(
      'SELECT id, full_name FROM dsas WHERE mobile_number = $1 AND id <> $2',
      [normalizedMobile, id]
    );
    if (duplicate.rows.length > 0) {
      return res.status(409).json({
        error: `Another DSA (${duplicate.rows[0].full_name}) already uses mobile number ${normalizedMobile}.`,
      });
    }

    const effectiveDnc =
      status === 'Do Not Contact'
        ? true
        : status !== current.status && current.status === 'Do Not Contact' && do_not_contact === current.do_not_contact
        ? false
        : Boolean(do_not_contact);

    const consentChanged = consent_status !== current.consent_status;

    await db.query(
      `UPDATE dsas
       SET full_name = $1,
           mobile_number = $2,
           business_name = $3,
           city = $4,
           state = $5,
           email = $6,
           dsa_category = $7,
           source_of_lead = $8,
           additional_notes = $9,
           status = $10,
           consent_status = $11,
           consent_updated_at = CASE WHEN $12 THEN NOW() ELSE consent_updated_at END,
           do_not_contact = $13,
           priority = $14,
           max_retries = $15,
           updated_at = NOW()
       WHERE id = $16`,
      [
        String(full_name).trim(),
        normalizedMobile,
        business_name ? String(business_name).trim() : null,
        String(city).trim(),
        String(state).trim(),
        email ? String(email).trim() : null,
        dsa_category ? String(dsa_category).trim() : null,
        source_of_lead ? String(source_of_lead).trim() : 'Manual Entry',
        additional_notes ? String(additional_notes).trim() : null,
        status,
        consent_status,
        consentChanged,
        effectiveDnc,
        priority,
        Math.max(0, parseInt(max_retries, 10) || 0),
        id,
      ]
    );

    const dsa = await syncDsaEligibility(id);
    res.json({ dsa });
  } catch (err) {
    next(err);
  }
}

async function updateDsaStatus(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const { status } = req.body;

    if (!id) return res.status(400).json({ error: 'Invalid DSA ID.' });
    if (!DSA_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid DSA sales status.' });
    }

    const currentRes = await db.query('SELECT id, status FROM dsas WHERE id = $1', [id]);
    if (currentRes.rows.length === 0) {
      return res.status(404).json({ error: 'DSA not found.' });
    }

    const dncUpdate = status === 'Do Not Contact' ? true : currentRes.rows[0].status === 'Do Not Contact' ? false : undefined;

    await db.query(
      `UPDATE dsas
       SET status = $1,
           do_not_contact = COALESCE($2, do_not_contact),
           updated_at = NOW()
       WHERE id = $3`,
      [status, dncUpdate === undefined ? null : dncUpdate, id]
    );

    const dsa = await syncDsaEligibility(id);
    res.json({ dsa });
  } catch (err) {
    next(err);
  }
}

async function updateCallingControls(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ error: 'Invalid DSA ID.' });

    const existingRes = await db.query('SELECT * FROM dsas WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'DSA not found.' });
    }
    const current = existingRes.rows[0];

    const {
      consent_status = current.consent_status,
      do_not_contact = current.do_not_contact,
      priority = current.priority,
      max_retries = current.max_retries,
      reset_retries = false,
    } = req.body;

    if (!CONSENT_STATUSES.includes(consent_status)) {
      return res.status(400).json({ error: 'Invalid consent status.' });
    }
    if (!PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: 'Invalid priority.' });
    }

    const consentChanged = consent_status !== current.consent_status;

    await db.query(
      `UPDATE dsas
       SET consent_status = $1,
           consent_updated_at = CASE WHEN $2 THEN NOW() ELSE consent_updated_at END,
           do_not_contact = $3,
           priority = $4,
           max_retries = $5,
           retry_count = CASE WHEN $6 THEN 0 ELSE retry_count END,
           updated_at = NOW()
       WHERE id = $7`,
      [
        consent_status,
        consentChanged,
        Boolean(do_not_contact),
        priority,
        Math.max(0, parseInt(max_retries, 10) || 0),
        Boolean(reset_retries),
        id,
      ]
    );

    const dsa = await syncDsaEligibility(id);
    res.json({ dsa });
  } catch (err) {
    next(err);
  }
}

async function reactivateDsa(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const {
      new_status = 'Contacted',
      consent_granted = false,
      note = '',
    } = req.body;

    if (!id) return res.status(400).json({ error: 'Invalid DSA ID.' });
    if (!consent_granted) {
      return res.status(400).json({
        error: 'Explicit new valid calling permission/consent is required to reactivate this lead.',
      });
    }
    if (!DSA_STATUSES.includes(new_status) || new_status === 'Not Interested' || new_status === 'Do Not Contact') {
      return res.status(400).json({
        error: 'Please choose an active sales status (e.g. Contacted, Interested, Follow-up Required).',
      });
    }

    const existingRes = await db.query('SELECT * FROM dsas WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'DSA not found.' });
    }

    await db.query(
      `UPDATE dsas
       SET status = $1,
           consent_status = 'Granted',
           consent_updated_at = NOW(),
           do_not_contact = FALSE,
           retry_count = 0,
           reactivated_with_consent_at = NOW(),
           additional_notes = CASE
             WHEN $2 <> '' THEN TRIM(CONCAT(COALESCE(additional_notes, ''), E'\n[Reactivated with consent]: ', $2))
             ELSE additional_notes
           END,
           updated_at = NOW()
       WHERE id = $3`,
      [new_status, String(note || '').trim(), id]
    );

    const dsa = await syncDsaEligibility(id);
    res.json({ dsa });
  } catch (err) {
    next(err);
  }
}

async function deleteDsa(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ error: 'Invalid DSA ID.' });

    const result = await db.query('DELETE FROM dsas WHERE id = $1 RETURNING id, full_name', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'DSA not found.' });
    }

    res.json({ message: 'DSA deleted successfully.', dsa: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listDsas,
  getDsaById,
  createDsa,
  updateDsa,
  updateDsaStatus,
  updateCallingControls,
  reactivateDsa,
  deleteDsa,
};
