-- Kroger OAuth tokens for Honey, Dinner? Prefixed hd_ because this project is
-- shared with Prompt Library. Service role only (no anon/authenticated policies).
-- Refresh tokens are stored per app user id, never a Kroger profile id.

create table if not exists public.hd_kroger_auth (
  app_user_id text primary key,
  refresh_token text not null,
  access_token text,
  access_expires_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.hd_kroger_oauth_pending (
  state text primary key,
  app_user_id text not null,
  code_verifier text not null,
  created_at timestamptz not null default now()
);

create index if not exists hd_kroger_oauth_pending_created_at_idx
  on public.hd_kroger_oauth_pending (created_at);

alter table public.hd_kroger_auth enable row level security;
alter table public.hd_kroger_oauth_pending enable row level security;

revoke all on public.hd_kroger_auth from anon, authenticated;
revoke all on public.hd_kroger_oauth_pending from anon, authenticated;

comment on table public.hd_kroger_auth is 'Honey, Dinner? Kroger refresh/access tokens, keyed by RevenueCat app user id. Service role only.';
comment on table public.hd_kroger_oauth_pending is 'Short-lived Kroger OAuth PKCE state for Honey, Dinner? Service role only.';
