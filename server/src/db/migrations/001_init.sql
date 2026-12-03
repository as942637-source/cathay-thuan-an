-- CATHAY CAREER AI — initial schema
-- Runs unchanged on PostgreSQL 15+ (Supabase) and on PGlite (embedded, local dev/tests).
-- Every business table carries office_id so the system can be cloned to other offices.

CREATE TABLE offices (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code          text NOT NULL UNIQUE,                 -- e.g. 'thuan-an'
  name          text NOT NULL,
  timezone      text NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE admin_users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id     uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE,
  email         text NOT NULL UNIQUE,
  display_name  text NOT NULL,
  password_hash text NOT NULL,
  role          text NOT NULL CHECK (role IN ('super_admin','office_staff')),
  ui_language   text NOT NULL DEFAULT 'vi' CHECK (ui_language IN ('vi','zh')),
  zalo_user_id  text,                                  -- manager's own Zalo id (follows the OA) for notifications
  active        boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE admin_sessions (
  token_hash    text PRIMARY KEY,                      -- sha256 of the cookie token; raw token never stored
  user_id       uuid NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  csrf_token    text NOT NULL,
  expires_at    timestamptz NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_sessions_user_idx ON admin_sessions(user_id);

CREATE TABLE recruitment_campaigns (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id     uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE,
  campaign_code text NOT NULL,                         -- value of ?campaign= / utm_campaign
  campaign_name text NOT NULL,
  channel       text NOT NULL,
  campaign_type text NOT NULL DEFAULT 'organic',       -- organic | paid_ads | qr_code | referral | event
  start_date    date,
  end_date      date,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('draft','active','paused','ended')),
  budget_vnd    bigint NOT NULL DEFAULT 0,
  landing_path  text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (office_id, campaign_code)
);

CREATE TABLE candidates (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id                 uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE,
  candidate_code            text NOT NULL UNIQUE,      -- human friendly: TA-2612-0001
  full_name                 text,
  phone                     text,
  phone_normalized          text,                      -- 0xxxxxxxxx, used for duplicate detection
  zalo_user_id              text,
  email                     text,
  preferred_language        text NOT NULL DEFAULT 'vi' CHECK (preferred_language IN ('vi','zh','en')),
  age_or_eligibility_status text NOT NULL DEFAULT 'unknown'
                            CHECK (age_or_eligibility_status IN ('unknown','declared_18_plus','declared_under_18','needs_review')),
  education_level           text,
  employment_status         text,
  location                  text,
  work_type                 text NOT NULL DEFAULT 'undecided' CHECK (work_type IN ('full_time','part_time','undecided')),
  insurance_experience      text,
  license_status            text NOT NULL DEFAULT 'none' CHECK (license_status IN ('none','interested','preparing','exam_registered','passed','licensed')),
  recruitment_stage         text NOT NULL DEFAULT 'new_lead',
  lead_source               text NOT NULL DEFAULT 'website',
  campaign_id               uuid REFERENCES recruitment_campaigns(id) ON DELETE SET NULL,
  landing_page              text,
  referrer                  text,
  consent_status            text NOT NULL DEFAULT 'none' CHECK (consent_status IN ('none','granted','withdrawn')),
  consent_timestamp         timestamptz,
  assigned_manager          uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  interest_level            text NOT NULL DEFAULT 'unknown' CHECK (interest_level IN ('unknown','low','medium','high')),
  motivation                text,                      -- why they are interested (discovery stage)
  main_needs                text,
  top_concerns              text[] NOT NULL DEFAULT '{}',
  exam_intent               text NOT NULL DEFAULT 'unknown' CHECK (exam_intent IN ('unknown','yes','no','later')),
  preferred_interview_time  text,
  ai_summary                text,
  last_activity_at          timestamptz NOT NULL DEFAULT now(),
  anonymized_at             timestamptz,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT candidates_stage_chk CHECK (recruitment_stage IN (
    'new_lead','ai_engaged','interested','interview_scheduled','interview_completed',
    'exam_preparation','license_obtained','onboarding','joined',
    'not_interested','follow_up_later','disqualified','withdrawn'))
);
CREATE INDEX candidates_office_stage_idx   ON candidates(office_id, recruitment_stage);
CREATE INDEX candidates_office_created_idx ON candidates(office_id, created_at DESC);
CREATE INDEX candidates_phone_idx          ON candidates(office_id, phone_normalized) WHERE phone_normalized IS NOT NULL;
CREATE INDEX candidates_email_idx          ON candidates(office_id, lower(email)) WHERE email IS NOT NULL;
CREATE INDEX candidates_zalo_idx           ON candidates(zalo_user_id) WHERE zalo_user_id IS NOT NULL;
CREATE INDEX candidates_assigned_idx       ON candidates(assigned_manager);
CREATE INDEX candidates_campaign_idx       ON candidates(campaign_id);

-- One person can reach us from several channels; each external id maps to one candidate.
CREATE TABLE channel_identities (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id     uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  channel          text NOT NULL CHECK (channel IN ('website','zalo','facebook','tiktok','threads')),
  external_user_id text NOT NULL,                      -- website: sha256(visitor token); others: platform user id
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (channel, external_user_id)
);
CREATE INDEX channel_identities_candidate_idx ON channel_identities(candidate_id);

CREATE TABLE conversations (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id         uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE,
  candidate_id      uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  channel           text NOT NULL CHECK (channel IN ('website','zalo','facebook','tiktok','threads')),
  conversation_id   text NOT NULL,                     -- external thread id (platform) or public id (website)
  language          text NOT NULL DEFAULT 'vi',
  ai_summary        text,
  mode              text NOT NULL DEFAULT 'ai' CHECK (mode IN ('ai','human_requested','human')),
  human_handoff     boolean GENERATED ALWAYS AS (mode <> 'ai') STORED,
  handoff_reason    text,
  taken_over_by     uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  status            text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  last_inbound_at   timestamptz,                       -- drives platform messaging windows (24h / 7d …)
  last_outbound_at  timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (channel, conversation_id)
);
CREATE INDEX conversations_candidate_idx ON conversations(candidate_id);
CREATE INDEX conversations_office_updated_idx ON conversations(office_id, updated_at DESC);
CREATE INDEX conversations_mode_idx ON conversations(office_id, mode) WHERE mode <> 'ai';

-- The "messages" column of the spec is normalised into its own table (one row per message).
CREATE TABLE messages (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role             text NOT NULL CHECK (role IN ('candidate','ai','manager','system')),
  content          text NOT NULL,                      -- what the person typed / what was shown
  content_redacted text,                               -- PII-masked copy: the only form ever sent to the LLM
  language         text,
  intent           text,
  knowledge_refs   jsonb NOT NULL DEFAULT '[]',        -- [{documentId, version, title}] used for the answer
  delivery_status  text NOT NULL DEFAULT 'stored'
                   CHECK (delivery_status IN ('stored','sent','mock','failed','blocked_policy','not_configured')),
  delivery_error   text,
  author_user_id   uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_conversation_idx ON messages(conversation_id, created_at);
CREATE INDEX messages_intent_idx ON messages(intent) WHERE intent IS NOT NULL;

CREATE TABLE interviews (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id    uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  interview_date  date NOT NULL,
  interview_time  time NOT NULL,
  status          text NOT NULL DEFAULT 'requested'
                  CHECK (status IN ('requested','confirmed','rescheduled','cancelled','completed','no_show')),
  interviewer     uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  location        text,
  notes           text,
  requested_via   text NOT NULL DEFAULT 'website',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX interviews_candidate_idx ON interviews(candidate_id);
CREATE INDEX interviews_date_idx ON interviews(interview_date, interview_time);

CREATE TABLE training_progress (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id       uuid NOT NULL UNIQUE REFERENCES candidates(id) ON DELETE CASCADE,
  training_stage     text NOT NULL DEFAULT 'not_started'
                     CHECK (training_stage IN ('not_started','orientation','course_in_progress','course_completed','exam_registered','exam_taken','licensed','onboarded')),
  exam_status        text NOT NULL DEFAULT 'not_registered' CHECK (exam_status IN ('not_registered','registered','passed','failed','retake')),
  exam_date          date,
  certificate_status text NOT NULL DEFAULT 'none' CHECK (certificate_status IN ('none','pending','issued')),
  training_notes     text,
  updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE knowledge_documents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id        uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE,
  title            text NOT NULL,
  category         text NOT NULL,                      -- company | office | full_time | part_time | commission | renewal | part_time_rewards | ranks | promotion | training | licensing | faq | interview
  topic_key        text,                               -- two APPROVED docs with the same topic_key+language but different text = conflict
  language         text NOT NULL CHECK (language IN ('vi','zh','en','all')),
  document_content text NOT NULL,
  source           text,
  version          integer NOT NULL DEFAULT 1,
  approval_status  text NOT NULL DEFAULT 'draft' CHECK (approval_status IN ('draft','pending_review','approved','archived')),
  approved_by      uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  approved_at      timestamptz,
  created_by       uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX knowledge_documents_status_idx ON knowledge_documents(office_id, approval_status, category);

CREATE TABLE knowledge_document_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id      uuid NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  version          integer NOT NULL,
  title            text NOT NULL,
  document_content text NOT NULL,
  approval_status  text NOT NULL,
  changed_by       uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, version)
);

CREATE TABLE knowledge_chunks (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id  uuid NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  chunk_index  integer NOT NULL,
  content      text NOT NULL,
  search_text  text NOT NULL,                          -- lower-cased, Vietnamese diacritics folded
  UNIQUE (document_id, chunk_index)
);

CREATE TABLE consent_records (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id         uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  consent_type         text NOT NULL,                  -- recruitment_processing | ai_processing_cross_border | follow_up_contact
  consent_text_version text NOT NULL,
  consent_timestamp    timestamptz NOT NULL DEFAULT now(),
  withdrawal_timestamp timestamptz,
  source_channel       text NOT NULL
);
CREATE INDEX consent_records_candidate_idx ON consent_records(candidate_id);

-- Audit trail. candidate_id is deliberately NOT a foreign key: the log must survive a deletion request
-- (it then only keeps the candidate_code, never personal data).
CREATE TABLE activity_logs (
  id            bigserial PRIMARY KEY,
  office_id     uuid,
  candidate_id  uuid,
  action        text NOT NULL,
  actor         text NOT NULL,                         -- user:<uuid> | ai | system | candidate
  details       jsonb NOT NULL DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_logs_candidate_idx ON activity_logs(candidate_id, created_at DESC);
CREATE INDEX activity_logs_office_idx ON activity_logs(office_id, created_at DESC);

CREATE TABLE notifications (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id      uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE,
  type           text NOT NULL CHECK (type IN ('new_lead','interview_request','high_interest','exam_preparation','human_help_required','knowledge_conflict','knowledge_gap','follow_up_due','system')),
  candidate_id   uuid REFERENCES candidates(id) ON DELETE CASCADE,
  title          text NOT NULL,
  payload        jsonb NOT NULL DEFAULT '{}',
  zalo_status    text NOT NULL DEFAULT 'not_configured' CHECK (zalo_status IN ('not_configured','mock','sent','failed','skipped')),
  zalo_error     text,
  read_at        timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_office_idx ON notifications(office_id, created_at DESC);

CREATE TABLE automation_rules (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id   uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE,
  rule_key    text NOT NULL,
  enabled     boolean NOT NULL DEFAULT true,
  config      jsonb NOT NULL DEFAULT '{}',
  updated_by  uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (office_id, rule_key)
);

CREATE TABLE automation_runs (
  id           bigserial PRIMARY KEY,
  office_id    uuid NOT NULL,
  rule_key     text NOT NULL,
  candidate_id uuid,
  status       text NOT NULL CHECK (status IN ('done','skipped','failed')),
  details      jsonb NOT NULL DEFAULT '{}',
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX automation_runs_office_idx ON automation_runs(office_id, created_at DESC);

-- Follow-up tasks: created by automation, contacted only after a manager approves.
CREATE TABLE tasks (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id     uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE,
  candidate_id  uuid REFERENCES candidates(id) ON DELETE CASCADE,
  type          text NOT NULL,                         -- follow_up | call | document | other
  title         text NOT NULL,
  due_at        timestamptz,
  status        text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review','approved','done','dismissed')),
  created_by    text NOT NULL,                         -- user:<id> | system
  assigned_to   uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tasks_office_status_idx ON tasks(office_id, status);

-- Raw inbound webhook events, for idempotency (platforms retry) and debugging. Bodies are not stored.
CREATE TABLE channel_events (
  id                bigserial PRIMARY KEY,
  channel           text NOT NULL,
  external_event_id text NOT NULL,
  received_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (channel, external_event_id)
);

-- Anonymous visit counter for the funnel (no IP, no cookie id, no personal data).
CREATE TABLE page_visits (
  id          bigserial PRIMARY KEY,
  office_id   uuid NOT NULL,
  source      text NOT NULL DEFAULT 'direct',
  campaign_id uuid,
  path        text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX page_visits_office_idx ON page_visits(office_id, created_at);

-- Threads (and later other platforms) content publishing. Threads has no general DM API.
CREATE TABLE content_posts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id     uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE,
  channel       text NOT NULL CHECK (channel IN ('threads')),
  text          text NOT NULL,
  link_url      text,
  campaign_id   uuid REFERENCES recruitment_campaigns(id) ON DELETE SET NULL,
  status        text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','mock','failed')),
  external_id   text,
  error         text,
  published_at  timestamptz,
  created_by    uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE office_settings (
  office_id   uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE,
  key         text NOT NULL,
  value       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (office_id, key)
);
