-- =====================================================================
--  MBOOK – part 2: coins & gifts, messages, live, market, friend finder
--  Paste ALL of this into Supabase → SQL Editor → New query → Run.
--  Run part 1 (schema.sql) first. Safe to run again.
-- =====================================================================

-- ---------- coins on the profile (changed only by the server) ----------
alter table public.profiles add column if not exists coins bigint not null default 1000;
alter table public.profiles add column if not exists gifts_received bigint not null default 0;
alter table public.profiles add column if not exists last_bonus timestamptz;
alter table public.profiles add column if not exists website text default '';

-- notifications can now also be gifts
alter table public.notifications add column if not exists gift_id text;
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in ('like','comment','follow','gift','mention'));

-- ---------- gifts ----------
create table if not exists public.gift_catalog (
  id text primary key,
  name text not null,
  emoji text not null,
  price int not null check (price > 0),
  cat text not null default 'love',
  sort int not null default 0
);
insert into public.gift_catalog (id, name, emoji, price, cat, sort) values
  ('rose','Rose','🌹',1,'love',1), ('pirate','Pirate Ship','🏴‍☠️',1,'fun',2), ('heart','Heart','❤️',5,'love',3),
  ('letter','Love Letter','💌',10,'love',4), ('balloon','Balloon','🎈',20,'fun',5), ('choco','Chocolate Box','🍫',30,'love',6),
  ('flyheart','Flying Heart','💝',40,'love',7), ('teddy','Teddy Bear','🧸',50,'love',8), ('cupid','Cupid Arrow','💘',80,'love',9),
  ('bouquet','Flower Basket','💐',100,'love',10), ('music','Music Box','🎶',120,'fun',11), ('globe','Snow Globe','☃️',150,'fun',12),
  ('star','Star Fall','🌠',200,'special',13), ('pearl','Ocean Pearl','🦪',250,'special',14), ('fireworks','Fireworks','🎆',300,'fun',15),
  ('diamond','Diamond','💎',500,'luxury',16), ('money','Treasure','💰',700,'luxury',17), ('ring','Diamond Ring','💍',1000,'luxury',18),
  ('rocket','Rocket','🚀',1500,'fun',19), ('crown','Golden Crown','👑',2000,'luxury',20), ('planet','Planet','🪐',2500,'special',21),
  ('unicorn','Unicorn','🦄',3000,'special',22), ('galaxy','Galaxy','🌌',4000,'special',23), ('jet','Private Jet','✈️',5000,'luxury',24),
  ('lion','Lion King','🦁',6000,'luxury',25), ('car','Sports Car','🏎️',7000,'luxury',26), ('yacht','Luxury Yacht','🛥️',8000,'luxury',27),
  ('castle','Royal Castle','🏰',10000,'luxury',28)
on conflict (id) do update set name = excluded.name, emoji = excluded.emoji, price = excluded.price, cat = excluded.cat, sort = excluded.sort;

-- every coin movement, for the wallet history
create table if not exists public.wallet_tx (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount int not null,
  kind text not null check (kind in ('bonus','gift_sent','gift_received')),
  gift_id text references public.gift_catalog(id),
  other_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists wallet_user_idx on public.wallet_tx (user_id, created_at desc);

create or replace function public.send_gift(p_gift text, p_to uuid, p_video uuid default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); cost int; bal bigint;
begin
  if me is null then raise exception 'login'; end if;
  if p_to = me then raise exception 'self'; end if;
  select g.price into cost from gift_catalog g where g.id = p_gift;
  if cost is null then raise exception 'gift'; end if;
  update profiles set coins = coins - cost where id = me and coins >= cost returning coins into bal;
  if bal is null then raise exception 'coins'; end if;
  update profiles set coins = coins + cost, gifts_received = gifts_received + 1 where id = p_to;
  if not found then raise exception 'user'; end if;
  insert into wallet_tx (user_id, amount, kind, gift_id, other_id) values
    (me, -cost, 'gift_sent', p_gift, p_to), (p_to, cost, 'gift_received', p_gift, me);
  insert into notifications (user_id, actor_id, type, video_id, gift_id) values (p_to, me, 'gift', p_video, p_gift);
  return bal;
end $$;

-- free daily coins (once every 20 hours)
create or replace function public.claim_bonus()
returns bigint language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); bal bigint;
begin
  update profiles set coins = coins + 100, last_bonus = now()
    where id = me and (last_bonus is null or last_bonus < now() - interval '20 hours') returning coins into bal;
  if bal is null then raise exception 'wait'; end if;
  insert into wallet_tx (user_id, amount, kind) values (me, 100, 'bonus');
  return bal;
end $$;

-- ---------- private messages ----------
create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references public.profiles(id) on delete cascade,
  b uuid not null references public.profiles(id) on delete cascade,
  last_text text not null default '',
  last_sender uuid,
  last_at timestamptz not null default now(),
  unique (a, b),
  check (a < b)
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists messages_chat_idx on public.messages (chat_id, created_at desc);

create or replace function public.open_chat(other uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); x uuid; y uuid; cid uuid;
begin
  if me is null or other is null or other = me then raise exception 'chat'; end if;
  if not exists (select 1 from profiles where id = other) then raise exception 'user'; end if;
  x := least(me, other); y := greatest(me, other);
  insert into chats (a, b) values (x, y) on conflict (a, b) do nothing;
  select id into cid from chats where a = x and b = y;
  return cid;
end $$;

create or replace function public.on_message() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update chats set last_text = left(new.body, 120), last_sender = new.sender_id, last_at = new.created_at where id = new.chat_id;
  return new;
end $$;
drop trigger if exists message_trg on public.messages;
create trigger message_trg after insert on public.messages for each row execute function public.on_message();

-- ---------- live ----------
create table if not exists public.lives (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default '' check (char_length(title) <= 100),
  started_at timestamptz not null default now(),
  heartbeat timestamptz not null default now(),
  ended_at timestamptz
);
create index if not exists lives_active_idx on public.lives (heartbeat desc) where ended_at is null;

-- ---------- market ----------
create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 80),
  price numeric(10,2) not null check (price >= 0),
  currency text not null default 'EUR' check (currency in ('EUR','USD','ALL','GBP','CHF')),
  category text not null default 'other' check (category in ('electronics','fashion','home','cars','sport','other')),
  description text not null default '' check (char_length(description) <= 1000),
  photo_url text not null default '',
  city text not null default '' check (char_length(city) <= 60),
  sold boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists listings_new_idx on public.listings (created_at desc);

-- ---------- friend finder (location shared only with mutual followers, only when switched on) ----------
create table if not exists public.locations (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  sharing boolean not null default true,
  updated_at timestamptz not null default now()
);
-- keep only ~100 m precision
create or replace function public.on_location() returns trigger language plpgsql as $$
begin
  new.lat := round(new.lat::numeric, 3);
  new.lng := round(new.lng::numeric, 3);
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists location_trg on public.locations;
create trigger location_trg before insert or update on public.locations for each row execute function public.on_location();

-- ---------- security ----------
alter table public.gift_catalog enable row level security;
alter table public.wallet_tx enable row level security;
alter table public.chats enable row level security;
alter table public.messages enable row level security;
alter table public.lives enable row level security;
alter table public.listings enable row level security;
alter table public.locations enable row level security;

do $$ begin
  drop policy if exists "read gifts" on public.gift_catalog; create policy "read gifts" on public.gift_catalog for select using (true);
  drop policy if exists "own wallet" on public.wallet_tx;    create policy "own wallet" on public.wallet_tx for select using (auth.uid() = user_id);

  drop policy if exists "my chats" on public.chats; create policy "my chats" on public.chats for select using (auth.uid() in (a, b));
  drop policy if exists "read my messages" on public.messages; create policy "read my messages" on public.messages for select
    using (exists (select 1 from public.chats c where c.id = chat_id and auth.uid() in (c.a, c.b)));
  drop policy if exists "send message" on public.messages; create policy "send message" on public.messages for insert
    with check (auth.uid() = sender_id and read = false and exists (select 1 from public.chats c where c.id = chat_id and auth.uid() in (c.a, c.b)));
  drop policy if exists "mark read" on public.messages; create policy "mark read" on public.messages for update
    using (sender_id <> auth.uid() and exists (select 1 from public.chats c where c.id = chat_id and auth.uid() in (c.a, c.b)));

  drop policy if exists "read lives" on public.lives; create policy "read lives" on public.lives for select using (true);
  drop policy if exists "start live" on public.lives; create policy "start live" on public.lives for insert with check (auth.uid() = host_id and ended_at is null);
  drop policy if exists "update own live" on public.lives; create policy "update own live" on public.lives for update using (auth.uid() = host_id);

  drop policy if exists "read listings" on public.listings; create policy "read listings" on public.listings for select using (true);
  drop policy if exists "sell" on public.listings; create policy "sell" on public.listings for insert with check (auth.uid() = seller_id);
  drop policy if exists "edit own listing" on public.listings; create policy "edit own listing" on public.listings for update using (auth.uid() = seller_id);
  drop policy if exists "delete own listing" on public.listings; create policy "delete own listing" on public.listings for delete using (auth.uid() = seller_id);

  drop policy if exists "see friends location" on public.locations; create policy "see friends location" on public.locations for select using (
    auth.uid() = user_id or (sharing
      and exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = user_id)
      and exists (select 1 from public.follows f where f.follower_id = user_id and f.following_id = auth.uid())));
  drop policy if exists "set own location" on public.locations; create policy "set own location" on public.locations for insert with check (auth.uid() = user_id);
  drop policy if exists "update own location" on public.locations; create policy "update own location" on public.locations for update using (auth.uid() = user_id);
  drop policy if exists "delete own location" on public.locations; create policy "delete own location" on public.locations for delete using (auth.uid() = user_id);
end $$;

grant select on all tables in schema public to anon, authenticated;
grant insert, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke update on public.lives, public.listings, public.locations, public.messages from anon, authenticated;
grant update (title, heartbeat, ended_at) on public.lives to authenticated;
grant update (title, price, currency, category, description, photo_url, city, sold) on public.listings to authenticated;
grant update (lat, lng, sharing) on public.locations to authenticated;
grant update (read) on public.messages to authenticated;
grant update (website) on public.profiles to authenticated;
grant execute on function public.send_gift(text, uuid, uuid) to authenticated;
grant execute on function public.claim_bonus() to authenticated;
grant execute on function public.open_chat(uuid) to authenticated;

-- live updates for messages
do $$ begin
  begin alter publication supabase_realtime add table public.messages; exception when others then null; end;
  begin alter publication supabase_realtime add table public.chats; exception when others then null; end;
end $$;
