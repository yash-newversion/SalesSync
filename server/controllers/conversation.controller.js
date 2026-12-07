const db = require('../config/db');
const { COMMUNICATION_TYPES, INTEREST_LEVELS, DSA_STATUSES } = require('../constants');
const { syncDsaEligibility } = require('../services/eligibility.service');

async function listConversations(req, res, next) {
  try {
    const { dsa_id = '', communication_type = '', interest_level = '', search = '' } = req.query;
    const conditions = [];
    const params = [];

    if (dsa_id) {
      params.push(parseInt(dsa_id, 10));
      conditions.push(`c.dsa_id = $${params.length}`);
    }
    if (communication_type) {
      params.push(communication_type);
      conditions.push(`c.communication_type = $${params.length}`);
    }
    if (interest_level) {
      params.push(interest_level);
      conditions.push(`c.interest_level = $${params.length}`);
    }
    if (search.trim()) {
      params.push(`%${search.trim()}%`);
      conditions.push(
        `(d.full_name ILIKE $${params.length} OR d.mobile_number ILIKE $${params.length} OR c.summary ILIKE $${params.length})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await db.query(
      `SELECT
         c.*,
         d.full_name AS dsa_name,
         d.mobile_number,
         d.status AS dsa_status,
         u.name AS created_by_name
       FROM conversations c
       JOIN dsas d ON d.id = c.dsa_id
       LEFT JOIN users u ON u.id = c.created_by
       ${whereClause}
       ORDER BY c.conversation_date DESC, c.conversation_time DESC, c.id DESC
       LIMIT 100`,
      params
    );

    res.json({ conversations: result.rows });
  } catch (err) {
    next(err);
  }
}

async function createConversation(req, res, next) {
  const client = await db.getClient();
  try {
    const {
      dsa_id,
      conversation_date,
      conversation_time,
      communication_type = 'Phone Call',
      summary,
      detailed_notes,
      questions_asked,
      objections,
      interest_level = 'Medium',
      outcome,
      next_action,
      follow_up_date,
      dsa_status,
    } = req.body;

    if (!dsa_id || !summary || !String(summary).trim()) {
      return res.status(400).json({ error: 'DSA and conversation summary are required.' });
    }
    if (!COMMUNICATION_TYPES.includes(communication_type)) {
      return res.status(400).json({ error: 'Invalid communication type.' });
    }
    if (!INTEREST_LEVELS.includes(interest_level)) {
      return res.status(400).json({ error: 'Invalid interest level.' });
    }
    if (dsa_status && !DSA_STATUSES.includes(dsa_status)) {
      return res.status(400).json({ error: 'Invalid DSA status.' });
    }

    await client.query('BEGIN');

    const dsaRes = await client.query('SELECT id, status FROM dsas WHERE id = $1', [dsa_id]);
    if (dsaRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'DSA not found.' });
    }

    const dateVal = conversation_date || new Date().toISOString().slice(0, 10);
    const timeVal = conversation_time || new Date().toTimeString().slice(0, 8);

    const convRes = await client.query(
      `INSERT INTO conversations (
        dsa_id, conversation_date, conversation_time, communication_type,
        summary, detailed_notes, questions_asked, objections,
        interest_level, outcome, next_action, follow_up_date, source, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'manual', $13)
      RETURNING *`,
      [
        dsa_id,
        dateVal,
        timeVal,
        communication_type,
        String(summary).trim(),
        detailed_notes ? String(detailed_notes).trim() : null,
        questions_asked ? String(questions_asked).trim() : null,
        objections ? String(objections).trim() : null,
        interest_level,
        outcome ? String(outcome).trim() : null,
        next_action ? String(next_action).trim() : null,
        follow_up_date || null,
        req.user?.id || null,
      ]
    );

    const currentStatus = dsaRes.rows[0].status;
    const nextStatus = dsa_status || (currentStatus === 'New Lead' ? 'Contacted' : currentStatus);

    const nextDnc = nextStatus === 'Do Not Contact';

    await client.query(
      `UPDATE dsas
       SET last_contacted_at = GREATEST(
             COALESCE(last_contacted_at, '-infinity'::timestamptz),
             ($1::date + $2::time)::timestamptz
           ),
           status = $3,
           do_not_contact = CASE WHEN $4 THEN TRUE ELSE do_not_contact END,
           updated_at = NOW()
       WHERE id = $5`,
      [dateVal, timeVal, nextStatus, nextDnc, dsa_id]
    );

    await syncDsaEligibility(dsa_id, client);
    await client.query('COMMIT');
    res.status(201).json({ conversation: convRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

async function deleteConversation(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ error: 'Invalid conversation ID.' });

    const result = await db.query('DELETE FROM conversations WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }
    res.json({ message: 'Conversation deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listConversations,
  createConversation,
  deleteConversation,
};

