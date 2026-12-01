-- What the commenter was watching when they posted, as a clock time (the
-- player's program date time). The stream runs about half a minute behind
-- the ceremony, so this, not created_at, is where a comment belongs in the
-- replay. NULL when their player couldn't say: the site falls back to a
-- typical delay.
alter table public.livestream_comments add column seen_at timestamptz;

-- The coordinator's off switch for the comments, in case the public link
-- draws spam. One row, so reading it is reading the switch. Off hides the
-- comments from guests and stops new ones; nothing is deleted.
create table public.livestream_chat (
  id boolean primary key default true check (id),
  closed_at timestamptz
);
insert into public.livestream_chat default values;

-- Server-only, like guests: RLS on and no policies.
alter table public.livestream_chat enable row level security;
