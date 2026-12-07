const db = require('../config/db');
const { DEMO_STATUSES } = require('../constants');
const { syncDsaEligibility } = require('../services/eligibility.service');

async function listDemos(req, res, next) {
  try {
    const { filter = 'all', status = '', dsa_id = '' } = req.query;
    const conditions = [];
    const params = [];

    if (dsa_id) {
      params.push(parseInt(dsa_id, 10));
      conditions.push(`dm.dsa_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`dm.status = $${params.length}`);
    }

    if (filter === 'upcoming') {
      conditions.push(`dm.demo_date >= CURRENT_DATE AND dm.status IN ('Scheduled', 'Rescheduled')`);
    } else if (filter === 'past') {
      conditions.push(`(dm.demo_date < CURRENT_DATE OR dm.status IN ('Completed', 'Cancelled', 'No-show'))`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderClause =
      filter === 'upcoming'
        ? 'ORDER BY dm.demo_date ASC, dm.demo_time ASC, dm.id ASC'
        : 'ORDER BY dm.demo_date DESC, dm.demo_time DESC, dm.id DESC';

    const result = await db.query(
      `SELECT
         dm.*,
         d.full_name AS dsa_name,
         d.mobile_number AS contact_number,
         d.business_name,
         d.city,
         d.state,
         d.status AS dsa_status
       FROM demos dm
       JOIN dsas d ON d.id = dm.dsa_id
       ${whereClause}
       ${orderClause}`,
      params
    );

    res.json({ demos: result.rows });
  } catch (err) {
    next(err);
  }
}

async function createDemo(req, res, next) {
  const client = await db.getClient();
  try {
    const {
      dsa_id,
      demo_date,
      demo_time,
      assigned_person,
      meeting_link,
      notes,
    } = req.body;

    if (!dsa_id || !demo_date || !demo_time || !assigned_person) {
      return res.status(400).json({
        error: 'DSA, demo date, demo time, and assigned person are required.',
      });
    }

    await client.query('BEGIN');

    const dsaRes = await client.query('SELECT id FROM dsas WHERE id = $1', [dsa_id]);
    if (dsaRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'DSA not found.' });
    }

    const demoRes = await client.query(
      `INSERT INTO demos (
        dsa_id, demo_date, demo_time, assigned_person, meeting_link, notes, status, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'Scheduled', $7)
      RETURNING *`,
      [
        dsa_id,
        demo_date,
        demo_time,
        String(assigned_person).trim(),
        meeting_link ? String(meeting_link).trim() : null,
        notes ? String(notes).trim() : null,
        req.user?.id || null,
      ]
    );

    // Automatically update DSA status to Demo Scheduled
    await client.query(
      `UPDATE dsas
       SET status = 'Demo Scheduled', updated_at = NOW()
       WHERE id = $1`,
      [dsa_id]
    );

    await syncDsaEligibility(dsa_id, client);
    await client.query('COMMIT');
    res.status(201).json({ demo: demoRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

async function updateDemo(req, res, next) {
  const client = await db.getClient();
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ error: 'Invalid demo ID.' });

    await client.query('BEGIN');
    const existingRes = await client.query('SELECT * FROM demos WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Demo not found.' });
    }
    const current = existingRes.rows[0];

    const {
      demo_date = current.demo_date,
      demo_time = current.demo_time,
      assigned_person = current.assigned_person,
      meeting_link = current.meeting_link,
      notes = current.notes,
      feedback = current.feedback,
      status = current.status,
    } = req.body;

    if (!DEMO_STATUSES.includes(status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid demo status.' });
    }

    const updatedRes = await client.query(
      `UPDATE demos
       SET demo_date = $1,
           demo_time = $2,
           assigned_person = $3,
           meeting_link = $4,
           notes = $5,
           feedback = $6,
           status = $7,
           updated_at = NOW()
       WHERE id = $8
       RETURNING *`,
      [
        demo_date,
        demo_time,
        String(assigned_person).trim(),
        meeting_link ? String(meeting_link).trim() : null,
        notes ? String(notes).trim() : null,
        feedback ? String(feedback).trim() : null,
        status,
        id,
      ]
    );

    if (status === 'Scheduled' || status === 'Rescheduled') {
      await client.query(
        `UPDATE dsas SET status = 'Demo Scheduled', updated_at = NOW() WHERE id = $1`,
        [current.dsa_id]
      );
    } else if (status === 'Completed') {
      await client.query(
        `UPDATE dsas
         SET status = CASE WHEN status = 'Demo Scheduled' THEN 'Demo Completed' ELSE status END,
             updated_at = NOW()
         WHERE id = $1`,
        [current.dsa_id]
      );
    }

    await syncDsaEligibility(current.dsa_id, client);
    await client.query('COMMIT');
    res.json({ demo: updatedRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

async function deleteDemo(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!id) return res.status(400).json({ error: 'Invalid demo ID.' });

    const result = await db.query('DELETE FROM demos WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Demo not found.' });
    }
    res.json({ message: 'Demo deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listDemos,
  createDemo,
  updateDemo,
  deleteDemo,
};

