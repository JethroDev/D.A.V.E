-- Signal Desk — planned relational schema (NOT yet applied; awaiting backend approval).

create type source_type as enum ('rss', 'x', 'reddit', 'api', 'website');
create type data_origin as enum ('sample', 'imported');
create type story_status as enum ('developing', 'ongoing', 'settled');

create table sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type source_type not null,
  homepage_url text not null,
  feed_url text,                      -- RSS/API endpoint, handle, subreddit, etc.
  config jsonb not null default '{}', -- per-type ingestion settings
  is_active boolean not null default true,
  last_fetched_at timestamptz,        -- for future scheduled ingestion
  origin data_origin not null default 'imported',
  created_at timestamptz not null default now()
);

create table articles (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references sources(id) on delete restrict,
  external_id text,                   -- tweet id, reddit t3_ id, API id when available
  original_url text not null,         -- kept exactly as received
  normalized_url text not null,       -- lowercased host, no scheme/www/tracking params/trailing slash
  title text not null,
  summary text,
  published_at timestamptz,
  collected_at timestamptz not null default now(),
  raw jsonb,                          -- original payload for re-processing
  origin data_origin not null default 'imported'
);
-- Duplicate prevention
create unique index articles_normalized_url_uniq on articles (normalized_url);
create unique index articles_source_external_uniq on articles (source_id, external_id) where external_id is not null;
create index articles_published_idx on articles (published_at desc);

create table story_groups (
  id uuid primary key default gen_random_uuid(),
  headline text not null,
  summary text,
  topics text[] not null default '{}',
  status story_status not null default 'developing',
  first_seen_at timestamptz not null default now(),
  last_updated_at timestamptz not null default now(),
  origin data_origin not null default 'imported'
);

-- Many-to-many: articles keep their own source/URL; grouping is additive.
create table story_group_articles (
  story_group_id uuid not null references story_groups(id) on delete cascade,
  article_id uuid not null references articles(id) on delete cascade,
  is_primary boolean not null default false,
  added_at timestamptz not null default now(),
  primary key (story_group_id, article_id)
);

-- Per-user saved stories (requires sign-in)
create table saved_stories (
  user_id uuid not null,
  story_group_id uuid not null references story_groups(id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, story_group_id)
);
