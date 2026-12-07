const db = require('../config/db');
const { FOLLOWUP_STATUSES } = require('../constants');
const { syncDsaEligibility } = require('../services/eligibility.service');

async function listFollowups(req, res, next) {
  try {
    const { filter = 'all', status = '', dsa_id = '' } = req.query;
    const conditions = [];
    const params = [];

    if (dsa_id) {
      params.push(parseInt(dsa_id, 10));
      conditions.push(`f.dsa_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`f.status = $${params.length}`);
    }

    if (filter === 'today') {
      conditions.push(`f.followup_date = CURRENT_DATE AND f.status IN ('Pending', 'Rescheduled')`);
    } else if (filter === 'upcoming') {
      conditions.push(`f.followup_date > CURRENT_DATE AND f.status IN ('Pending', 'Rescheduled')`);
    } else if (filter === 'overdue') {
      conditions.push(`f.followup_date < CURRENT_DATE AND f.status IN ('Pending', 'Rescheduled')`);
    } else if (filter === 'completed') {
      conditions.push(`f.status = 'Completed'`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await db.query(
      `SELECT
         f.*,
         d.full_name AS dsa_name,
         d.mobile_number,
         d.city,
         d.state,
         d.status AS dsa_status
       FROM followups f
       JOIN dsas d ON d.id = f.dsa_id
       ${whereClause}
       ORDER BY
         CASE WHEN f.status IN ('Pending', 'Rescheduled') THEN 0 ELSE 1 END,
         f.followup_date ASC,
         f.followup_time ASC,
         f.id DESC`,
      params
    );

    res.json({ followups: result.rows });
  } catch (err) {
    next(err);
  }
}

async function createFollowup(req, res, next) {
  try {
    const { dsa_id, followup_date, followup_time, reason, notes } = req.body;

    if (!dsa_id || !followup_date || !followup_time || !reason) {
      return res.status(400).json({
        error: 'DSA, follow-up date, follow-up time, and reason are required.',
      });
    }

    const dsaRes = await db.query('SELECT id FROM dsas WHERE id = $1', [dsa_id]);
    if (dsaRes.rows.length === 0) {
      return res.status(404).json({ error: 'DSA not found.' });
    }

    const result = await db.query(
      `INSERT INTO followups (
        dsa_id, followup_date, followup_time, reason, notes, status, created_by
      )
      VALUES ($1, $2, $3, $4, $5, 'Pending', $6)
      RETURNING *`,
      [
        dsa_id,
        followup_date,
        followup_time,
        String(reason).trim(),
        notes ? String(notes).trim() : null,
        req.user?.id || null,
      ]
    );

    await syncDsaEligibility(dsa_id);
    res.status(201).json({ followup: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function updateFollowup(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ error: 'Invalid follow-up ID.' });

    const existingRes = await db.query('SELECT * FROM followups WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Follow-up not found.' });
    }
    const current = existingRes.rows[0];

    const {
      followup_date = current.followup_date,
      followup_time = current.followup_time,
      reason = current.reason,
      notes = current.notes,
      status = current.status,
    } = req.body;

    if (!FOLLOWUP_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid follow-up status.' });
    }

    const result = await db.query(
      `UPDATE followups
       SET followup_date = $1,
           followup_time = $2,
           reason = $3,
           notes = $4,
           status = $5,
           updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [
        followup_date,
        followup_time,
        String(reason).trim(),
        notes ? String(notes).trim() : null,
        status,
        id,
      ]
    );

    await syncDsaEligibility(current.dsa_id);
    res.json({ followup: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function deleteFollowup(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ error: 'Invalid follow-up ID.' });

    const result = await db.query('DELETE FROM followups WHERE id = $1 RETURNING id, dsa_id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Follow-up not found.' });
    }
    await syncDsaEligibility(result.rows[0].dsa_id);
    res.json({ message: 'Follow-up deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listFollowups,
  createFollowup,
  updateFollowup,
  deleteFollowup,
};

