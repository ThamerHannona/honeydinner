-- Push alerts for Honey, Dinner? shared kitchens.
-- One row per household device (hd_devices.token): its Expo push token and the
-- member's alert switches, so a partner's phone knows whether to ping you.
-- Service role only (the hd-push edge function); RLS on with no policies, like
-- the other hd_ tables in this shared project.
create table if not exists public.hd_push_devices (
  device_token text primary key references public.hd_devices(token) on delete cascade,
  household_id uuid not null references public.hd_households(id) on delete cascade,
  member_id text not null,
  expo_token text,
  vote_alerts boolean not null default true,
  expiry_alerts boolean not null default true,
  last_notify_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists hd_push_devices_household_idx on public.hd_push_devices (household_id);

alter table public.hd_push_devices enable row level security;
revoke all on public.hd_push_devices from anon, authenticated;

comment on table public.hd_push_devices is 'Honey, Dinner? per-device Expo push token and alert switches (partner votes, expiry). Written only by the hd-push edge function.';
