-- PostgreSQL Schema for Lightweight DSA Sales & AI Calling Management

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'sales_manager',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dsas (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  mobile_number VARCHAR(25) NOT NULL UNIQUE,
  business_name VARCHAR(200),
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  email VARCHAR(255),
  dsa_category VARCHAR(100),
  source_of_lead VARCHAR(120) NOT NULL DEFAULT 'Manual Entry',
  additional_notes TEXT,
  status VARCHAR(40) NOT NULL DEFAULT 'New Lead' CHECK (
    status IN (
      'New Lead',
      'Contacted',
      'Interested',
      'Follow-up Required',
      'Demo Scheduled',
      'Demo Completed',
      'Converted',
      'Not Interested',
      'Do Not Contact'
    )
  ),
  last_contacted_at TIMESTAMPTZ,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS calls (
  id SERIAL PRIMARY KEY,
  dsa_id INTEGER NOT NULL REFERENCES dsas(id) ON DELETE CASCADE,
  initiated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  direction VARCHAR(20) NOT NULL DEFAULT 'outbound' CHECK (direction IN ('outbound', 'inbound')),
  provider VARCHAR(50) NOT NULL DEFAULT 'pipecat',
  external_call_id VARCHAR(150) UNIQUE,
  call_status VARCHAR(40) NOT NULL DEFAULT 'queued' CHECK (
    call_status IN ('queued', 'initiated', 'ringing', 'in_progress', 'completed', 'failed', 'no_answer', 'cancelled')
  ),
  call_outcome VARCHAR(80),
  ai_summary TEXT,
  ai_suggested_interest VARCHAR(30),
  ai_recommended_followup TEXT,
  ai_suggested_status VARCHAR(40),
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversations (
  id SERIAL PRIMARY KEY,
  dsa_id INTEGER NOT NULL REFERENCES dsas(id) ON DELETE CASCADE,
  call_id INTEGER REFERENCES calls(id) ON DELETE SET NULL,
  conversation_date DATE NOT NULL DEFAULT CURRENT_DATE,
  conversation_time TIME NOT NULL DEFAULT CURRENT_TIME,
  communication_type VARCHAR(40) NOT NULL DEFAULT 'Phone Call' CHECK (
    communication_type IN ('Phone Call', 'WhatsApp', 'In-person', 'Other')
  ),
  summary TEXT NOT NULL,
  detailed_notes TEXT,
  questions_asked TEXT,
  objections TEXT,
  interest_level VARCHAR(30) NOT NULL DEFAULT 'Medium' CHECK (
    interest_level IN ('High', 'Medium', 'Low', 'Not Interested')
  ),
  outcome VARCHAR(100),
  next_action TEXT,
  follow_up_date DATE,
  source VARCHAR(30) NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'ai_call')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS demos (
  id SERIAL PRIMARY KEY,
  dsa_id INTEGER NOT NULL REFERENCES dsas(id) ON DELETE CASCADE,
  demo_date DATE NOT NULL,
  demo_time TIME NOT NULL,
  assigned_person VARCHAR(120) NOT NULL,
  meeting_link TEXT,
  notes TEXT,
  feedback TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'Scheduled' CHECK (
    status IN ('Scheduled', 'Completed', 'Rescheduled', 'Cancelled', 'No-show')
  ),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS followups (
  id SERIAL PRIMARY KEY,
  dsa_id INTEGER NOT NULL REFERENCES dsas(id) ON DELETE CASCADE,
  followup_date DATE NOT NULL,
  followup_time TIME NOT NULL,
  reason TEXT NOT NULL,
  notes TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'Pending' CHECK (
    status IN ('Pending', 'Completed', 'Rescheduled', 'Cancelled')
  ),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS call_recordings (
  id SERIAL PRIMARY KEY,
  call_id INTEGER NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
  dsa_id INTEGER NOT NULL REFERENCES dsas(id) ON DELETE CASCADE,
  recording_url TEXT NOT NULL,
  format VARCHAR(20) DEFAULT 'wav',
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS call_transcripts (
  id SERIAL PRIMARY KEY,
  call_id INTEGER NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
  dsa_id INTEGER NOT NULL REFERENCES dsas(id) ON DELETE CASCADE,
  transcript_text TEXT NOT NULL,
  segments JSONB NOT NULL DEFAULT '[]'::jsonb,
  language VARCHAR(20) NOT NULL DEFAULT 'en',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast querying and dashboard aggregations
CREATE INDEX IF NOT EXISTS idx_dsas_status ON dsas(status);
CREATE INDEX IF NOT EXISTS idx_dsas_city_state ON dsas(city, state);
CREATE INDEX IF NOT EXISTS idx_dsas_full_name ON dsas(full_name);
CREATE INDEX IF NOT EXISTS idx_dsas_last_contacted ON dsas(last_contacted_at DESC);

CREATE INDEX IF NOT EXISTS idx_conversations_dsa_id ON conversations(dsa_id);
CREATE INDEX IF NOT EXISTS idx_conversations_date_time ON conversations(conversation_date DESC, conversation_time DESC);

CREATE INDEX IF NOT EXISTS idx_demos_dsa_id ON demos(dsa_id);
CREATE INDEX IF NOT EXISTS idx_demos_date_status ON demos(demo_date, status);

CREATE INDEX IF NOT EXISTS idx_followups_dsa_id ON followups(dsa_id);
CREATE INDEX IF NOT EXISTS idx_followups_date_status ON followups(followup_date, status);

CREATE INDEX IF NOT EXISTS idx_calls_dsa_id ON calls(dsa_id);
CREATE INDEX IF NOT EXISTS idx_calls_created_at ON calls(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_call_recordings_call_id ON call_recordings(call_id);
CREATE INDEX IF NOT EXISTS idx_call_recordings_dsa_id ON call_recordings(dsa_id);
CREATE INDEX IF NOT EXISTS idx_call_transcripts_call_id ON call_transcripts(call_id);
CREATE INDEX IF NOT EXISTS idx_call_transcripts_dsa_id ON call_transcripts(dsa_id);

