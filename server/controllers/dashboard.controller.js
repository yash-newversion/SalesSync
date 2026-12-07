const db = require('../config/db');

async function getDashboard(req, res, next) {
  try {
    const [
      summaryRes,
      recentActivityRes,
      upcomingDemosRes,
      todaysFollowupsRes,
      pendingFollowupsRes,
      recentConversationsRes,
    ] = await Promise.all([
      db.query(`
        SELECT
          (SELECT COUNT(*)::int FROM dsas) AS total_dsas,
          (SELECT COUNT(*)::int FROM dsas WHERE status = 'Interested') AS interested_dsas,
          (SELECT COUNT(*)::int FROM conversations) AS conversations_completed,
          (SELECT COUNT(*)::int FROM demos WHERE status IN ('Scheduled', 'Rescheduled')) AS demos_scheduled,
          (SELECT COUNT(*)::int FROM followups WHERE status IN ('Pending', 'Rescheduled')) AS followups_pending,
          (SELECT COUNT(*)::int FROM dsas WHERE status = 'Converted') AS converted_dsas,
          (SELECT COUNT(*)::int FROM dsas WHERE status = 'Not Interested') AS not_interested
      `),
      db.query(`
        SELECT
          d.id AS dsa_id,
          d.full_name AS dsa_name,
          d.mobile_number,
          d.status AS current_status,
          d.last_contacted_at,
          lc.conversation_date AS last_conversation_date,
          lc.conversation_time AS last_conversation_time,
          lc.summary AS last_conversation_summary,
          lc.next_action
        FROM dsas d
        LEFT JOIN LATERAL (
          SELECT c.conversation_date, c.conversation_time, c.summary, c.next_action
          FROM conversations c
          WHERE c.dsa_id = d.id
          ORDER BY c.conversation_date DESC, c.conversation_time DESC, c.id DESC
          LIMIT 1
        ) lc ON true
        ORDER BY COALESCE(d.last_contacted_at, d.updated_at) DESC, d.id DESC
        LIMIT 8
      `),
      db.query(`
        SELECT
          dm.id,
          dm.dsa_id,
          d.full_name AS dsa_name,
          d.mobile_number AS contact_number,
          dm.demo_date,
          dm.demo_time,
          dm.assigned_person,
          dm.meeting_link,
          dm.status AS demo_status
        FROM demos dm
        JOIN dsas d ON d.id = dm.dsa_id
        WHERE dm.status IN ('Scheduled', 'Rescheduled')
          AND dm.demo_date >= CURRENT_DATE
        ORDER BY dm.demo_date ASC, dm.demo_time ASC, dm.id ASC
        LIMIT 10
      `),
      db.query(`
        SELECT
          f.id,
          f.dsa_id,
          d.full_name AS dsa_name,
          d.mobile_number,
          d.status AS dsa_status,
          f.followup_date,
          f.followup_time,
          f.reason,
          f.status AS followup_status
        FROM followups f
        JOIN dsas d ON d.id = f.dsa_id
        WHERE f.followup_date = CURRENT_DATE
          AND f.status IN ('Pending', 'Rescheduled')
        ORDER BY f.followup_time ASC, f.id ASC
        LIMIT 10
      `),
      db.query(`
        SELECT
          f.id,
          f.dsa_id,
          d.full_name AS dsa_name,
          d.mobile_number,
          d.status AS dsa_status,
          f.followup_date,
          f.followup_time,
          f.reason,
          f.status AS followup_status
        FROM followups f
        JOIN dsas d ON d.id = f.dsa_id
        WHERE f.status IN ('Pending', 'Rescheduled')
        ORDER BY f.followup_date ASC, f.followup_time ASC, f.id ASC
        LIMIT 12
      `),
      db.query(`
        SELECT
          c.id,
          c.dsa_id,
          d.full_name AS dsa_name,
          c.conversation_date,
          c.conversation_time,
          c.communication_type,
          c.outcome,
          c.interest_level,
          c.summary
        FROM conversations c
        JOIN dsas d ON d.id = c.dsa_id
        ORDER BY c.conversation_date DESC, c.conversation_time DESC, c.id DESC
        LIMIT 8
      `),
    ]);

    res.json({
      summary: summaryRes.rows[0],
      recentActivity: recentActivityRes.rows,
      upcomingDemos: upcomingDemosRes.rows,
      todaysFollowups: todaysFollowupsRes.rows,
      pendingFollowups: pendingFollowupsRes.rows,
      recentConversations: recentConversationsRes.rows,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboard,
};

