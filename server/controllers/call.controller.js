const db = require('../config/db');
const { DSA_STATUSES, INTEREST_LEVELS, normalizeMobile } = require('../constants');
const { syncDsaEligibility } = require('../services/eligibility.service');

async function listCalls(req, res, next) {
  try {
    const { dsa_id = '', status = '' } = req.query;
    const conditions = [];
    const params = [];

    if (dsa_id) {
      params.push(parseInt(dsa_id, 10));
      conditions.push(`cl.dsa_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`cl.call_status = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await db.query(
      `SELECT
         cl.*,
         d.full_name AS dsa_name,
         d.mobile_number,
         d.status AS dsa_status,
         u.name AS initiated_by_name,
         COALESCE(
           (SELECT json_agg(cr ORDER BY cr.created_at DESC) FROM call_recordings cr WHERE cr.call_id = cl.id),
           '[]'::json
         ) AS recordings,
         COALESCE(
           (SELECT json_agg(ct ORDER BY ct.created_at DESC) FROM call_transcripts ct WHERE ct.call_id = cl.id),
           '[]'::json
         ) AS transcripts
       FROM calls cl
       JOIN dsas d ON d.id = cl.dsa_id
       LEFT JOIN users u ON u.id = cl.initiated_by
       ${whereClause}
       ORDER BY cl.created_at DESC
       LIMIT 100`,
      params
    );

    res.json({ calls: result.rows });
  } catch (err) {
    next(err);
  }
}

async function getIntegrationStatus(req, res) {
  res.json({
    dispatchConfigured: Boolean(process.env.AI_CALL_DISPATCH_URL),
    webhookSecretConfigured: Boolean(process.env.AI_WEBHOOK_SECRET),
    supportedEngines: ['n8n', 'pipecat'],
    endpoints: {
      initiateCall: 'POST /api/calls/initiate',
      aiWebhook: 'POST /api/webhooks/ai-call',
      attachRecording: 'POST /api/calls/:id/recording',
      attachTranscript: 'POST /api/calls/:id/transcript',
    },
  });
}

async function initiateCall(req, res, next) {
  try {
    const { dsa_id, provider = 'pipecat', metadata = {} } = req.body;
    if (!dsa_id) {
      return res.status(400).json({ error: 'dsa_id is required.' });
    }

    const dsa = await syncDsaEligibility(dsa_id);
    if (!dsa) {
      return res.status(404).json({ error: 'DSA not found.' });
    }

    if (dsa.calling_eligibility !== 'Eligible') {
      return res.status(409).json({
        eligible: false,
        calling_eligibility: dsa.calling_eligibility,
        error: `Lead cannot be called (${dsa.calling_eligibility}): ${dsa.eligibility_reason}`,
      });
    }

    const dispatchUrl = process.env.AI_CALL_DISPATCH_URL;
    if (!dispatchUrl) {
      return res.status(400).json({
        configured: false,
        error:
          'External AI calling engine (n8n / Pipecat) is not configured. Set AI_CALL_DISPATCH_URL in .env to enable outbound AI calls.',
      });
    }

    const callRes = await db.query(
      `INSERT INTO calls (dsa_id, initiated_by, direction, provider, call_status, started_at, metadata)
       VALUES ($1, $2, 'outbound', $3, 'queued', NOW(), $4)
       RETURNING *`,
      [dsa.id, req.user?.id || null, provider, JSON.stringify(metadata)]
    );
    const call = callRes.rows[0];

    const response = await fetch(dispatchUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.AI_WEBHOOK_SECRET
          ? { 'x-webhook-secret': process.env.AI_WEBHOOK_SECRET }
          : {}),
      },
      body: JSON.stringify({
        call_id: call.id,
        dsa: {
          id: dsa.id,
          full_name: dsa.full_name,
          mobile_number: dsa.mobile_number,
          business_name: dsa.business_name,
          city: dsa.city,
          state: dsa.state,
          status: dsa.status,
        },
        metadata,
      }),
    });

    if (!response.ok) {
      await db.query(
        `UPDATE calls SET call_status = 'failed', updated_at = NOW() WHERE id = $1`,
        [call.id]
      );
      return res.status(502).json({
        error: `AI calling provider responded with status ${response.status}.`,
        callId: call.id,
      });
    }

    const providerData = await response.json().catch(() => ({}));
    const updated = await db.query(
      `UPDATE calls
       SET call_status = 'initiated',
           external_call_id = COALESCE($1, external_call_id),
           updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [providerData.external_call_id || null, call.id]
    );

    await syncDsaEligibility(dsa.id);
    res.status(201).json({ call: updated.rows[0], providerResponse: providerData });
  } catch (err) {
    next(err);
  }
}

async function attachRecording(req, res, next) {
  try {
    const callId = parseInt(req.params.id, 10);
    const { recording_url, format = 'wav', duration_seconds = 0 } = req.body;
    if (!callId || !recording_url) {
      return res.status(400).json({ error: 'Valid call ID and recording_url are required.' });
    }

    const callRes = await db.query('SELECT id, dsa_id FROM calls WHERE id = $1', [callId]);
    if (callRes.rows.length === 0) {
      return res.status(404).json({ error: 'Call record not found.' });
    }

    const result = await db.query(
      `INSERT INTO call_recordings (call_id, dsa_id, recording_url, format, duration_seconds)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [callId, callRes.rows[0].dsa_id, recording_url, format, parseInt(duration_seconds, 10) || 0]
    );

    res.status(201).json({ recording: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

async function attachTranscript(req, res, next) {
  try {
    const callId = parseInt(req.params.id, 10);
    const { transcript_text, segments = [], language = 'en' } = req.body;
    if (!callId || !transcript_text) {
      return res.status(400).json({ error: 'Valid call ID and transcript_text are required.' });
    }

    const callRes = await db.query('SELECT id, dsa_id FROM calls WHERE id = $1', [callId]);
    if (callRes.rows.length === 0) {
      return res.status(404).json({ error: 'Call record not found.' });
    }

    const result = await db.query(
      `INSERT INTO call_transcripts (call_id, dsa_id, transcript_text, segments, language)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [callId, callRes.rows[0].dsa_id, transcript_text, JSON.stringify(segments), language]
    );

    res.status(201).json({ transcript: result.rows[0] });
  } catch (err) {
    next(err);
  }
}

/**
 * Webhook endpoint for Node.js / n8n / Pipecat post-call ingestion.
 * Stores call record, recording, transcript, AI summary/suggestions,
 * links a conversation to the DSA profile, and optionally updates DSA status.
 */
async function handleAiCallWebhook(req, res, next) {
  const client = await db.getClient();
  try {
    const {
      call_id,
      external_call_id,
      dsa_id,
      mobile_number,
      provider = 'pipecat',
      direction = 'outbound',
      call_status = 'completed',
      call_outcome,
      duration_seconds = 0,
      started_at,
      ended_at,
      recording_url,
      recording_format = 'wav',
      transcript_text,
      segments = [],
      language = 'en',
      ai_summary,
      ai_suggested_interest,
      ai_recommended_followup,
      ai_suggested_status,
      objections,
      questions_asked,
      auto_create_conversation = true,
      auto_update_status = true,
      metadata = {},
    } = req.body;

    await client.query('BEGIN');

    let resolvedDsaId = dsa_id ? parseInt(dsa_id, 10) : null;
    if (!resolvedDsaId && mobile_number) {
      const normalized = normalizeMobile(mobile_number);
      const dsaLookup = await client.query('SELECT id FROM dsas WHERE mobile_number = $1', [
        normalized,
      ]);
      if (dsaLookup.rows.length > 0) {
        resolvedDsaId = dsaLookup.rows[0].id;
      }
    }

    let callRow = null;
    if (call_id) {
      const existing = await client.query('SELECT * FROM calls WHERE id = $1', [call_id]);
      if (existing.rows.length > 0) callRow = existing.rows[0];
    } else if (external_call_id) {
      const existing = await client.query('SELECT * FROM calls WHERE external_call_id = $1', [
        external_call_id,
      ]);
      if (existing.rows.length > 0) callRow = existing.rows[0];
    }

    if (!resolvedDsaId && callRow) {
      resolvedDsaId = callRow.dsa_id;
    }

    if (!resolvedDsaId) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error: 'Target DSA could not be resolved from dsa_id, mobile_number, or existing call.',
      });
    }

    if (callRow) {
      const updatedCall = await client.query(
        `UPDATE calls
         SET call_status = $1,
             call_outcome = COALESCE($2, call_outcome),
             ai_summary = COALESCE($3, ai_summary),
             ai_suggested_interest = COALESCE($4, ai_suggested_interest),
             ai_recommended_followup = COALESCE($5, ai_recommended_followup),
             ai_suggested_status = COALESCE($6, ai_suggested_status),
             duration_seconds = COALESCE($7, duration_seconds),
             started_at = COALESCE($8, started_at),
             ended_at = COALESCE($9, ended_at),
             metadata = metadata || $10::jsonb,
             updated_at = NOW()
         WHERE id = $11
         RETURNING *`,
        [
          call_status,
          call_outcome || null,
          ai_summary || null,
          ai_suggested_interest || null,
          ai_recommended_followup || null,
          ai_suggested_status || null,
          parseInt(duration_seconds, 10) || 0,
          started_at || null,
          ended_at || new Date().toISOString(),
          JSON.stringify(metadata),
          callRow.id,
        ]
      );
      callRow = updatedCall.rows[0];
    } else {
      const insertedCall = await client.query(
        `INSERT INTO calls (
          dsa_id, direction, provider, external_call_id, call_status, call_outcome,
          ai_summary, ai_suggested_interest, ai_recommended_followup, ai_suggested_status,
          duration_seconds, started_at, ended_at, metadata
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING *`,
        [
          resolvedDsaId,
          direction,
          provider,
          external_call_id || null,
          call_status,
          call_outcome || null,
          ai_summary || null,
          ai_suggested_interest || null,
          ai_recommended_followup || null,
          ai_suggested_status || null,
          parseInt(duration_seconds, 10) || 0,
          started_at || new Date().toISOString(),
          ended_at || new Date().toISOString(),
          JSON.stringify(metadata),
        ]
      );
      callRow = insertedCall.rows[0];
    }

    let recordingRow = null;
    if (recording_url) {
      const recRes = await client.query(
        `INSERT INTO call_recordings (call_id, dsa_id, recording_url, format, duration_seconds)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [
          callRow.id,
          resolvedDsaId,
          recording_url,
          recording_format,
          parseInt(duration_seconds, 10) || 0,
        ]
      );
      recordingRow = recRes.rows[0];
    }

    let transcriptRow = null;
    if (transcript_text) {
      const trRes = await client.query(
        `INSERT INTO call_transcripts (call_id, dsa_id, transcript_text, segments, language)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [callRow.id, resolvedDsaId, transcript_text, JSON.stringify(segments), language]
      );
      transcriptRow = trRes.rows[0];
    }

    let conversationRow = null;
    if (auto_create_conversation && ai_summary) {
      const interest = INTEREST_LEVELS.includes(ai_suggested_interest)
        ? ai_suggested_interest
        : 'Medium';
      const convRes = await client.query(
        `INSERT INTO conversations (
          dsa_id, call_id, conversation_date, conversation_time, communication_type,
          summary, detailed_notes, questions_asked, objections,
          interest_level, outcome, next_action, source
        )
        VALUES ($1, $2, CURRENT_DATE, CURRENT_TIME, 'Phone Call', $3, $4, $5, $6, $7, $8, $9, 'ai_call')
        RETURNING *`,
        [
          resolvedDsaId,
          callRow.id,
          ai_summary,
          transcript_text ? 'Attached from AI call transcript.' : null,
          questions_asked || null,
          objections || null,
          interest,
          call_outcome || null,
          ai_recommended_followup || null,
        ]
      );
      conversationRow = convRes.rows[0];
    }

    const shouldUpdateStatus =
      Boolean(auto_update_status && ai_suggested_status && DSA_STATUSES.includes(ai_suggested_status));
    const shouldSetDnc = shouldUpdateStatus && ai_suggested_status === 'Do Not Contact';
    const isRetryAttempt = call_status === 'failed' || call_status === 'no_answer';

    await client.query(
      `UPDATE dsas
       SET last_contacted_at = NOW(),
           status = CASE WHEN $1 THEN $2::varchar ELSE status END,
           do_not_contact = CASE WHEN $3 THEN TRUE ELSE do_not_contact END,
           retry_count = CASE
             WHEN $4 THEN retry_count + 1
             WHEN $5::varchar = 'completed' THEN 0
             ELSE retry_count
           END,
           updated_at = NOW()
       WHERE id = $6`,
      [
        shouldUpdateStatus,
        ai_suggested_status || 'Contacted',
        shouldSetDnc,
        isRetryAttempt,
        call_status,
        resolvedDsaId,
      ]
    );

    await syncDsaEligibility(resolvedDsaId, client);
    await client.query('COMMIT');
    res.status(201).json({
      call: callRow,
      recording: recordingRow,
      transcript: transcriptRow,
      conversation: conversationRow,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  listCalls,
  getIntegrationStatus,
  initiateCall,
  attachRecording,
  attachTranscript,
  handleAiCallWebhook,
};

