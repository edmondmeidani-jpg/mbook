-- =====================================================================
--  MBOOK – database (Supabase / Postgres)
--  Paste ALL of this into Supabase → SQL Editor → New query → Run.
--  Safe to run again: it only creates what is missing.
-- =====================================================================

-- ---------- tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9._]{3,24}$'),
  display_name text default '',
  avatar_url text default '',
  bio text default '' check (char_length(bio) <= 160),
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  url text not null,
  poster_url text default '',
  caption text default '' check (char_length(caption) <= 300),
  hashtags text[] not null default '{}',
  sound text default '',
  likes_count int not null default 0,
  comments_count int not null default 0,
  saves_count int not null default 0,
  shares_count int not null default 0,
  views_count int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists videos_created_idx on public.videos (created_at desc);
create index if not exists videos_user_idx on public.videos (user_id, created_at desc);
create index if not exists videos_tags_idx on public.videos using gin (hashtags);

create table if not exists public.likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create table if not exists public.saves (
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists comments_video_idx on public.comments (video_id, created_at desc);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,   -- who receives it
  actor_id uuid not null references public.profiles(id) on delete cascade,  -- who did it
  type text not null check (type in ('like','comment','follow')),
  video_id uuid references public.videos(id) on delete cascade,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notif_user_idx on public.notifications (user_id, created_at desc);

-- ---------- new account → profile (username chosen at sign-up) ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare u text;
begin
  u := lower(coalesce(new.raw_user_meta_data->>'username', ''));
  u := regexp_replace(u, '[^a-z0-9._]', '', 'g');
  if char_length(u) < 3 then u := 'user' || substr(replace(new.id::text, '-', ''), 1, 8); end if;
  if exists (select 1 from public.profiles where username = u) then
    u := left(u, 18) || substr(replace(new.id::text, '-', ''), 1, 5);
  end if;
  insert into public.profiles (id, username, display_name)
  values (new.id, u, coalesce(new.raw_user_meta_data->>'display_name', u));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- counters + notifications ----------
create or replace function public.on_like() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  if tg_op = 'INSERT' then
    update videos set likes_count = likes_count + 1 where id = new.video_id returning user_id into owner;
    if owner is not null and owner <> new.user_id then
      insert into notifications (user_id, actor_id, type, video_id) values (owner, new.user_id, 'like', new.video_id);
    end if;
    return new;
  else
    update videos set likes_count = greatest(likes_count - 1, 0) where id = old.video_id;
    return old;
  end if;
end $$;
drop trigger if exists likes_count_trg on public.likes;
create trigger likes_count_trg after insert or delete on public.likes for each row execute function public.on_like();

create or replace function public.on_save() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then update videos set saves_count = saves_count + 1 where id = new.video_id; return new;
  else update videos set saves_count = greatest(saves_count - 1, 0) where id = old.video_id; return old; end if;
end $$;
drop trigger if exists saves_count_trg on public.saves;
create trigger saves_count_trg after insert or delete on public.saves for each row execute function public.on_save();

create or replace function public.on_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  if tg_op = 'INSERT' then
    update videos set comments_count = comments_count + 1 where id = new.video_id returning user_id into owner;
    if owner is not null and owner <> new.user_id then
      insert into notifications (user_id, actor_id, type, video_id) values (owner, new.user_id, 'comment', new.video_id);
    end if;
    return new;
  else
    update videos set comments_count = greatest(comments_count - 1, 0) where id = old.video_id;
    return old;
  end if;
end $$;
drop trigger if exists comments_count_trg on public.comments;
create trigger comments_count_trg after insert or delete on public.comments for each row execute function public.on_comment();

create or replace function public.on_follow() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id, actor_id, type) values (new.following_id, new.follower_id, 'follow');
  return new;
end $$;
drop trigger if exists follow_notify_trg on public.follows;
create trigger follow_notify_trg after insert on public.follows for each row execute function public.on_follow();

-- shares and views: counted by the server, anyone may add one
create or replace function public.add_share(vid uuid) returns void
language sql security definer set search_path = public as $$
  update videos set shares_count = shares_count + 1 where id = vid;
$$;
create or replace function public.add_view(vid uuid) returns void
language sql security definer set search_path = public as $$
  update videos set views_count = views_count + 1 where id = vid;
$$;

-- profile numbers: followers, following, total likes received, videos
create or replace function public.profile_stats(uid uuid)
returns table (followers bigint, following bigint, likes bigint, videos bigint)
language sql stable security definer set search_path = public as $$
  select
    (select count(*) from follows where following_id = uid),
    (select count(*) from follows where follower_id = uid),
    (select coalesce(sum(likes_count), 0) from videos where user_id = uid),
    (select count(*) from videos where user_id = uid);
$$;

-- ---------- security (Row Level Security) ----------
alter table public.profiles enable row level security;
alter table public.videos enable row level security;
alter table public.likes enable row level security;
alter table public.saves enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;
alter table public.notifications enable row level security;

do $$ begin
  -- everyone can read public things
  drop policy if exists "read profiles" on public.profiles;   create policy "read profiles" on public.profiles for select using (true);
  drop policy if exists "read videos" on public.videos;       create policy "read videos" on public.videos for select using (true);
  drop policy if exists "read likes" on public.likes;         create policy "read likes" on public.likes for select using (true);
  drop policy if exists "read comments" on public.comments;   create policy "read comments" on public.comments for select using (true);
  drop policy if exists "read follows" on public.follows;     create policy "read follows" on public.follows for select using (true);
  -- saves and notifications are private
  drop policy if exists "read own saves" on public.saves;     create policy "read own saves" on public.saves for select using (auth.uid() = user_id);
  drop policy if exists "read own notif" on public.notifications; create policy "read own notif" on public.notifications for select using (auth.uid() = user_id);
  drop policy if exists "mark own notif" on public.notifications; create policy "mark own notif" on public.notifications for update using (auth.uid() = user_id);
  -- you only write your own rows
  drop policy if exists "edit own profile" on public.profiles; create policy "edit own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
  drop policy if exists "post video" on public.videos;   create policy "post video" on public.videos for insert with check (auth.uid() = user_id and likes_count = 0 and comments_count = 0 and saves_count = 0 and shares_count = 0 and views_count = 0);
  drop policy if exists "edit own video" on public.videos; create policy "edit own video" on public.videos for update using (auth.uid() = user_id);
  drop policy if exists "delete own video" on public.videos; create policy "delete own video" on public.videos for delete using (auth.uid() = user_id);
  drop policy if exists "like" on public.likes;     create policy "like" on public.likes for insert with check (auth.uid() = user_id);
  drop policy if exists "unlike" on public.likes;   create policy "unlike" on public.likes for delete using (auth.uid() = user_id);
  drop policy if exists "save" on public.saves;     create policy "save" on public.saves for insert with check (auth.uid() = user_id);
  drop policy if exists "unsave" on public.saves;   create policy "unsave" on public.saves for delete using (auth.uid() = user_id);
  drop policy if exists "comment" on public.comments; create policy "comment" on public.comments for insert with check (auth.uid() = user_id);
  drop policy if exists "delete comment" on public.comments; create policy "delete comment" on public.comments for delete
    using (auth.uid() = user_id or auth.uid() = (select v.user_id from public.videos v where v.id = video_id));
  drop policy if exists "follow" on public.follows;   create policy "follow" on public.follows for insert with check (auth.uid() = follower_id);
  drop policy if exists "unfollow" on public.follows; create policy "unfollow" on public.follows for delete using (auth.uid() = follower_id);
end $$;

-- table access for the app (row rules above decide what each user may see or change)
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to anon, authenticated;

-- only these columns can be changed by users; counters and the blue badge change only through the server
revoke update on public.videos from anon, authenticated;
grant update (caption, hashtags, sound, poster_url) on public.videos to authenticated;
revoke update on public.profiles from anon, authenticated;
grant update (username, display_name, avatar_url, bio) on public.profiles to authenticated;
revoke update on public.notifications from anon, authenticated;
grant update (read) on public.notifications to authenticated;

-- ---------- storage: videos and avatars (public to read, own folder to write) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('videos', 'videos', true, 52428800, array['video/mp4','video/webm','video/quicktime','image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 52428800;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true;

do $$ begin
  drop policy if exists "mbook read media" on storage.objects;
  create policy "mbook read media" on storage.objects for select using (bucket_id in ('videos','avatars'));
  drop policy if exists "mbook upload own" on storage.objects;
  create policy "mbook upload own" on storage.objects for insert to authenticated
    with check (bucket_id in ('videos','avatars') and (storage.foldername(name))[1] = auth.uid()::text);
  drop policy if exists "mbook update own" on storage.objects;
  create policy "mbook update own" on storage.objects for update to authenticated
    using (bucket_id in ('videos','avatars') and (storage.foldername(name))[1] = auth.uid()::text);
  drop policy if exists "mbook delete own" on storage.objects;
  create policy "mbook delete own" on storage.objects for delete to authenticated
    using (bucket_id in ('videos','avatars') and (storage.foldername(name))[1] = auth.uid()::text);
end $$;

-- live updates for comments and notifications
do $$ begin
  begin alter publication supabase_realtime add table public.comments; exception when others then null; end;
  begin alter publication supabase_realtime add table public.notifications; exception when others then null; end;
end $$;
