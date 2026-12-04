-- Guest videos for /photos, shown in the same grid as the photos.
--
-- A video never touches Supabase Storage. The untouched file goes from the
-- guest's browser to the home server (the same receiver that keeps photo
-- originals), then straight to Mux, which transcodes it into something every
-- browser can play. This row is only the bookkeeping that ties the two
-- together, plus the household and the hide switch.
--
-- Its own table rather than a `kind` column on guest_photos: a photo's
-- storage_path, width and height are all NOT NULL, and a video has none of
-- them. The gallery merges the two by created_at.

create type guest_video_status as enum (
    -- Row exists; the file is on its way home and/or to Mux.
    'uploading',
    -- Mux has the file and is making the playable copy.
    'processing',
    -- Playable. The only state the gallery shows.
    'ready',
    -- Mux gave up on it, or the guest left before it got there.
    'failed'
);

create table guest_videos (
    id uuid primary key default gen_random_uuid(),
    -- Null for videos the hosts post themselves, as with guest_photos.
    group_id smallint references guest_groups(id) on delete cascade,
    status guest_video_status not null default 'uploading',
    -- The untouched file reached the home server. Asserted by the browser, as
    -- original_at_home is for photos. False means the best copy we have is
    -- Mux's, so it is the one to chase the guest for.
    original_at_home boolean not null default false,
    -- Set once the browser starts sending to Mux, which is after the home pass.
    mux_upload_id text unique,
    mux_asset_id text unique,
    playback_id text,
    -- "16:9" or "9:16", from Mux. The lightbox sizes the player with it.
    aspect_ratio text,
    duration_seconds real,
    hidden boolean not null default false,
    created_at timestamptz not null default now()
);

-- The gallery reads only playable, visible videos, newest first.
create index guest_videos_gallery_idx
    on guest_videos (created_at desc)
    where status = 'ready' and not hidden;

-- Same posture as guest_photos: RLS on, no policies. Everything goes through
-- the secret key server-side.
alter table guest_videos enable row level security;
