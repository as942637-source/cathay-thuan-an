# Database schema

The source of truth is [`server/src/db/migrations/001_init.sql`](../server/src/db/migrations/001_init.sql), plus `002_pgvector_optional.sql`. Migrations run automatically at start-up (`npm run migrate` runs them manually) and are recorded in `schema_migrations`. The same SQL runs on Supabase/PostgreSQL 15+ and on PGlite.

## Entity overview

```mermaid
erDiagram
  offices ||--o{ admin_users : has
  offices ||--o{ candidates : has
  offices ||--o{ recruitment_campaigns : runs
  recruitment_campaigns ||--o{ candidates : "attributed to"
  candidates ||--o{ channel_identities : "known as"
  candidates ||--o{ conversations : has
  conversations ||--o{ messages : contains
  candidates ||--o{ interviews : requests
  candidates ||--o| training_progress : tracks
  candidates ||--o{ consent_records : gives
  candidates ||--o{ tasks : "follow-ups"
  candidates ||--o{ notifications : triggers
  knowledge_documents ||--o{ knowledge_document_versions : versions
  knowledge_documents ||--o{ knowledge_chunks : "indexed as"
  admin_users ||--o{ admin_sessions : "logs in"
```

## Key rules built into the schema

- **Recruitment stages** are enforced by `CHECK` on `candidates.recruitment_stage`.
  - Main path: `new_lead → ai_engaged → interested → interview_scheduled → interview_completed → exam_preparation → license_obtained → onboarding → joined`.
  - Side stages: `not_interested`, `follow_up_later`, `disqualified`, `withdrawn`.
- **Duplicate detection.** `candidates.phone_normalized` and `email` are indexed; the service merges on match. A platform identity (`channel_identities(channel, external_user_id)`) maps to exactly one candidate.
- **Website visitors** are stored as `sha256("visitor:" + token)`. The raw token is never stored.
- **Conversation modes:** `ai` (mode A), `human_requested` (mode B), `human` (mode C, takeover). `human_handoff` is a generated column.
- **Messages** keep the original `content`, the `content_redacted` text that was sent to the AI, and the honest `delivery_status` (`stored`, `sent`, `mock`, `not_configured`, `blocked_policy`, `failed`).
- **Knowledge base.**
  - Only `approval_status = 'approved'` documents are searched.
  - Editing an approved document creates a new version and returns it to `pending_review`.
  - Two approved documents with the same `topic_key` and language but different content count as a **conflict**; that topic is withheld from the AI and Allen is notified.
- **Deletion.** `candidates` rows cascade to conversations, messages, interviews, training, consents, identities, tasks and notifications. `activity_logs.candidate_id` is intentionally **not** a foreign key, so the audit trail survives a deletion; it keeps only the candidate code, never the deleted personal data.
- **Consent records** are append-only, with `consent_text_version` and `withdrawal_timestamp`.
- **`channel_events`** stores webhook event IDs for idempotency. Platforms retry deliveries.

## Tables

### `offices`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `code` | `text NOT NULL UNIQUE` | e.g. 'thuan-an' |
| `name` | `text NOT NULL` |  |
| `timezone` | `text NOT NULL DEFAULT 'Asia/Ho_Chi_Minh'` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |

### `admin_users`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `office_id` | `uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE` |  |
| `email` | `text NOT NULL UNIQUE` |  |
| `display_name` | `text NOT NULL` |  |
| `password_hash` | `text NOT NULL` |  |
| `role` | `text NOT NULL CHECK (role IN ('super_admin','office_staff'))` |  |
| `ui_language` | `text NOT NULL DEFAULT 'vi' CHECK (ui_language IN ('vi','zh'))` |  |
| `zalo_user_id` | `text` | manager's own Zalo id (follows the OA) for notifications |
| `active` | `boolean NOT NULL DEFAULT true` |  |
| `last_login_at` | `timestamptz` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |

### `admin_sessions`

| Column | Type / constraints | Note |
|---|---|---|
| `token_hash` | `text PRIMARY KEY` | sha256 of the cookie token; raw token never stored |
| `user_id` | `uuid NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE` |  |
| `csrf_token` | `text NOT NULL` |  |
| `expires_at` | `timestamptz NOT NULL` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |

### `recruitment_campaigns`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `office_id` | `uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE` |  |
| `campaign_code` | `text NOT NULL` | value of ?campaign= / utm_campaign |
| `campaign_name` | `text NOT NULL` |  |
| `channel` | `text NOT NULL` |  |
| `campaign_type` | `text NOT NULL DEFAULT 'organic'` | organic | paid_ads | qr_code | referral | event |
| `start_date` | `date` |  |
| `end_date` | `date` |  |
| `status` | `text NOT NULL DEFAULT 'active' CHECK (status IN ('draft','active','paused','ended'))` |  |
| `budget_vnd` | `bigint NOT NULL DEFAULT 0` |  |
| `landing_path` | `text` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| *(table)* | `UNIQUE (office_id, campaign_code)` |  |

### `candidates`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `office_id` | `uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE` |  |
| `candidate_code` | `text NOT NULL UNIQUE` | human friendly: TA-2612-0001 |
| `full_name` | `text` |  |
| `phone` | `text` |  |
| `phone_normalized` | `text` | 0xxxxxxxxx, used for duplicate detection |
| `zalo_user_id` | `text` |  |
| `email` | `text` |  |
| `preferred_language` | `text NOT NULL DEFAULT 'vi' CHECK (preferred_language IN ('vi','zh','en'))` |  |
| `age_or_eligibility_status` | `text NOT NULL DEFAULT 'unknown'` |  |
| *(table)* | `CHECK (age_or_eligibility_status IN ('unknown','declared_18_plus','declared_under_18','needs_review'))` |  |
| `education_level` | `text` |  |
| `employment_status` | `text` |  |
| `location` | `text` |  |
| `work_type` | `text NOT NULL DEFAULT 'undecided' CHECK (work_type IN ('full_time','part_time','undecided'))` |  |
| `insurance_experience` | `text` |  |
| `license_status` | `text NOT NULL DEFAULT 'none' CHECK (license_status IN ('none','interested','preparing','exam_registered','passed','licensed'))` |  |
| `recruitment_stage` | `text NOT NULL DEFAULT 'new_lead'` |  |
| `lead_source` | `text NOT NULL DEFAULT 'website'` |  |
| `campaign_id` | `uuid REFERENCES recruitment_campaigns(id) ON DELETE SET NULL` |  |
| `landing_page` | `text` |  |
| `referrer` | `text` |  |
| `consent_status` | `text NOT NULL DEFAULT 'none' CHECK (consent_status IN ('none','granted','withdrawn'))` |  |
| `consent_timestamp` | `timestamptz` |  |
| `assigned_manager` | `uuid REFERENCES admin_users(id) ON DELETE SET NULL` |  |
| `interest_level` | `text NOT NULL DEFAULT 'unknown' CHECK (interest_level IN ('unknown','low','medium','high'))` |  |
| `motivation` | `text` | why they are interested (discovery stage) |
| `main_needs` | `text` |  |
| `top_concerns` | `text[] NOT NULL DEFAULT '{}'` |  |
| `exam_intent` | `text NOT NULL DEFAULT 'unknown' CHECK (exam_intent IN ('unknown','yes','no','later'))` |  |
| `preferred_interview_time` | `text` |  |
| `ai_summary` | `text` |  |
| `last_activity_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| `anonymized_at` | `timestamptz` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| `updated_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| *(table)* | `CONSTRAINT candidates_stage_chk CHECK (recruitment_stage IN (` |  |

### `channel_identities`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `candidate_id` | `uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE` |  |
| `channel` | `text NOT NULL CHECK (channel IN ('website','zalo','facebook','tiktok','threads'))` |  |
| `external_user_id` | `text NOT NULL` | website: sha256(visitor token); others: platform user id |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| *(table)* | `UNIQUE (channel, external_user_id)` |  |

### `conversations`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `office_id` | `uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE` |  |
| `candidate_id` | `uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE` |  |
| `channel` | `text NOT NULL CHECK (channel IN ('website','zalo','facebook','tiktok','threads'))` |  |
| `conversation_id` | `text NOT NULL` | external thread id (platform) or public id (website) |
| `language` | `text NOT NULL DEFAULT 'vi'` |  |
| `ai_summary` | `text` |  |
| `mode` | `text NOT NULL DEFAULT 'ai' CHECK (mode IN ('ai','human_requested','human'))` |  |
| `human_handoff` | `boolean GENERATED ALWAYS AS (mode <> 'ai') STORED` |  |
| `handoff_reason` | `text` |  |
| `taken_over_by` | `uuid REFERENCES admin_users(id) ON DELETE SET NULL` |  |
| `status` | `text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed'))` |  |
| `last_inbound_at` | `timestamptz` | drives platform messaging windows (24h / 7d …) |
| `last_outbound_at` | `timestamptz` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| `updated_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| *(table)* | `UNIQUE (channel, conversation_id)` |  |

### `messages`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `conversation_id` | `uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE` |  |
| `role` | `text NOT NULL CHECK (role IN ('candidate','ai','manager','system'))` |  |
| `content` | `text NOT NULL` | what the person typed / what was shown |
| `content_redacted` | `text` | PII-masked copy: the only form ever sent to the LLM |
| `language` | `text` |  |
| `intent` | `text` |  |
| `knowledge_refs` | `jsonb NOT NULL DEFAULT '[]'` | [{documentId, version, title}] used for the answer |
| `delivery_status` | `text NOT NULL DEFAULT 'stored'` |  |
| *(table)* | `CHECK (delivery_status IN ('stored','sent','mock','failed','blocked_policy','not_configured'))` |  |
| `delivery_error` | `text` |  |
| `author_user_id` | `uuid REFERENCES admin_users(id) ON DELETE SET NULL` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |

### `interviews`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `candidate_id` | `uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE` |  |
| `interview_date` | `date NOT NULL` |  |
| `interview_time` | `time NOT NULL` |  |
| `status` | `text NOT NULL DEFAULT 'requested'` |  |
| *(table)* | `CHECK (status IN ('requested','confirmed','rescheduled','cancelled','completed','no_show'))` |  |
| `interviewer` | `uuid REFERENCES admin_users(id) ON DELETE SET NULL` |  |
| `location` | `text` |  |
| `notes` | `text` |  |
| `requested_via` | `text NOT NULL DEFAULT 'website'` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| `updated_at` | `timestamptz NOT NULL DEFAULT now()` |  |

### `training_progress`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `candidate_id` | `uuid NOT NULL UNIQUE REFERENCES candidates(id) ON DELETE CASCADE` |  |
| `training_stage` | `text NOT NULL DEFAULT 'not_started'` |  |
| *(table)* | `CHECK (training_stage IN ('not_started','orientation','course_in_progress','course_completed','exam_registered','exam_taken','licensed','onboarded'))` |  |
| `exam_status` | `text NOT NULL DEFAULT 'not_registered' CHECK (exam_status IN ('not_registered','registered','passed','failed','retake'))` |  |
| `exam_date` | `date` |  |
| `certificate_status` | `text NOT NULL DEFAULT 'none' CHECK (certificate_status IN ('none','pending','issued'))` |  |
| `training_notes` | `text` |  |
| `updated_at` | `timestamptz NOT NULL DEFAULT now()` |  |

### `knowledge_documents`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `office_id` | `uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE` |  |
| `title` | `text NOT NULL` |  |
| `category` | `text NOT NULL` | company | office | full_time | part_time | commission | renewal | part_time_rewards | ranks | promotion | training | licensing | faq | interview |
| `topic_key` | `text` | two APPROVED docs with the same topic_key+language but different text = conflict |
| `language` | `text NOT NULL CHECK (language IN ('vi','zh','en','all'))` |  |
| `document_content` | `text NOT NULL` |  |
| `source` | `text` |  |
| `version` | `integer NOT NULL DEFAULT 1` |  |
| `approval_status` | `text NOT NULL DEFAULT 'draft' CHECK (approval_status IN ('draft','pending_review','approved','archived'))` |  |
| `approved_by` | `uuid REFERENCES admin_users(id) ON DELETE SET NULL` |  |
| `approved_at` | `timestamptz` |  |
| `created_by` | `uuid REFERENCES admin_users(id) ON DELETE SET NULL` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| `updated_at` | `timestamptz NOT NULL DEFAULT now()` |  |

### `knowledge_document_versions`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `document_id` | `uuid NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE` |  |
| `version` | `integer NOT NULL` |  |
| `title` | `text NOT NULL` |  |
| `document_content` | `text NOT NULL` |  |
| `approval_status` | `text NOT NULL` |  |
| `changed_by` | `uuid REFERENCES admin_users(id) ON DELETE SET NULL` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| *(table)* | `UNIQUE (document_id, version)` |  |

### `knowledge_chunks`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `document_id` | `uuid NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE` |  |
| `chunk_index` | `integer NOT NULL` |  |
| `content` | `text NOT NULL` |  |
| `search_text` | `text NOT NULL` | lower-cased, Vietnamese diacritics folded |
| *(table)* | `UNIQUE (document_id, chunk_index)` |  |

### `consent_records`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `candidate_id` | `uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE` |  |
| `consent_type` | `text NOT NULL` | recruitment_processing | ai_processing_cross_border | follow_up_contact |
| `consent_text_version` | `text NOT NULL` |  |
| `consent_timestamp` | `timestamptz NOT NULL DEFAULT now()` |  |
| `withdrawal_timestamp` | `timestamptz` |  |
| `source_channel` | `text NOT NULL` |  |

### `activity_logs`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `bigserial PRIMARY KEY` |  |
| `office_id` | `uuid` |  |
| `candidate_id` | `uuid` |  |
| `action` | `text NOT NULL` |  |
| `actor` | `text NOT NULL` | user:<uuid> | ai | system | candidate |
| `details` | `jsonb NOT NULL DEFAULT '{}'` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |

### `notifications`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `office_id` | `uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE` |  |
| `type` | `text NOT NULL CHECK (type IN ('new_lead','interview_request','high_interest','exam_preparation','human_help_required','knowledge_conflict','knowledge_gap','follow_up_due','system'))` |  |
| `candidate_id` | `uuid REFERENCES candidates(id) ON DELETE CASCADE` |  |
| `title` | `text NOT NULL` |  |
| `payload` | `jsonb NOT NULL DEFAULT '{}'` |  |
| `zalo_status` | `text NOT NULL DEFAULT 'not_configured' CHECK (zalo_status IN ('not_configured','mock','sent','failed','skipped'))` |  |
| `zalo_error` | `text` |  |
| `read_at` | `timestamptz` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |

### `automation_rules`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `office_id` | `uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE` |  |
| `rule_key` | `text NOT NULL` |  |
| `enabled` | `boolean NOT NULL DEFAULT true` |  |
| `config` | `jsonb NOT NULL DEFAULT '{}'` |  |
| `updated_by` | `uuid REFERENCES admin_users(id) ON DELETE SET NULL` |  |
| `updated_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| *(table)* | `UNIQUE (office_id, rule_key)` |  |

### `automation_runs`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `bigserial PRIMARY KEY` |  |
| `office_id` | `uuid NOT NULL` |  |
| `rule_key` | `text NOT NULL` |  |
| `candidate_id` | `uuid` |  |
| `status` | `text NOT NULL CHECK (status IN ('done','skipped','failed'))` |  |
| `details` | `jsonb NOT NULL DEFAULT '{}'` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |

### `tasks`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `office_id` | `uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE` |  |
| `candidate_id` | `uuid REFERENCES candidates(id) ON DELETE CASCADE` |  |
| `type` | `text NOT NULL` | follow_up | call | document | other |
| `title` | `text NOT NULL` |  |
| `due_at` | `timestamptz` |  |
| `status` | `text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review','approved','done','dismissed'))` |  |
| `created_by` | `text NOT NULL` | user:<id> | system |
| `assigned_to` | `uuid REFERENCES admin_users(id) ON DELETE SET NULL` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| `updated_at` | `timestamptz NOT NULL DEFAULT now()` |  |

### `channel_events`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `bigserial PRIMARY KEY` |  |
| `channel` | `text NOT NULL` |  |
| `external_event_id` | `text NOT NULL` |  |
| `received_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| *(table)* | `UNIQUE (channel, external_event_id)` |  |

### `page_visits`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `bigserial PRIMARY KEY` |  |
| `office_id` | `uuid NOT NULL` |  |
| `source` | `text NOT NULL DEFAULT 'direct'` |  |
| `campaign_id` | `uuid` |  |
| `path` | `text` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |

### `content_posts`

| Column | Type / constraints | Note |
|---|---|---|
| `id` | `uuid PRIMARY KEY DEFAULT gen_random_uuid()` |  |
| `office_id` | `uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE` |  |
| `channel` | `text NOT NULL CHECK (channel IN ('threads'))` |  |
| `text` | `text NOT NULL` |  |
| `link_url` | `text` |  |
| `campaign_id` | `uuid REFERENCES recruitment_campaigns(id) ON DELETE SET NULL` |  |
| `status` | `text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','mock','failed'))` |  |
| `external_id` | `text` |  |
| `error` | `text` |  |
| `published_at` | `timestamptz` |  |
| `created_by` | `uuid REFERENCES admin_users(id) ON DELETE SET NULL` |  |
| `created_at` | `timestamptz NOT NULL DEFAULT now()` |  |

### `office_settings`

| Column | Type / constraints | Note |
|---|---|---|
| `office_id` | `uuid NOT NULL REFERENCES offices(id) ON DELETE CASCADE` |  |
| `key` | `text NOT NULL` |  |
| `value` | `jsonb NOT NULL` |  |
| `updated_at` | `timestamptz NOT NULL DEFAULT now()` |  |
| *(table)* | `PRIMARY KEY (office_id, key)` |  |