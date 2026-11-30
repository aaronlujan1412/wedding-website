-- Comments beside the ceremony livestream. Anyone with the link can post
-- under a name they type; hosts and the helpers' code can hide one. Hiding
-- keeps the row, so nothing a guest wrote is ever lost to a mis-tap.
create table public.livestream_comments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  body text not null check (char_length(body) between 1 and 280),
  -- An HMAC of the poster's IP (`fingerprint()` in lib/rate-limit.ts), the
  -- same as the RSVP throttle: what the per-minute limit counts, and never
  -- sent to a browser.
  fingerprint text not null,
  created_at timestamptz not null default now(),
  hidden_at timestamptz
);

-- The chat reads the newest visible comments; the limit counts one
-- caller's comments in the last minute.
create index livestream_comments_recent
  on public.livestream_comments (created_at desc)
  where hidden_at is null;
create index livestream_comments_by_caller
  on public.livestream_comments (fingerprint, created_at);

-- Server-only, like guests: RLS on and no policies, so anon and
-- authenticated are denied entirely. The site reads and writes it with the
-- secret key, after its own checks.
alter table public.livestream_comments enable row level security;
