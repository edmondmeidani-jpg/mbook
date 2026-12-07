-- Mbook 3: legendary cinematic gifts (safe to run more than once)
alter table public.gift_catalog add column if not exists video_url text;
insert into public.gift_catalog (id, name, emoji, price, cat, sort) values
  ('gorilla','King Gorilla','🦍',9000,'special',40),
  ('wolf','Golden Wolf','🐺',12000,'special',41),
  ('whale','Ocean Whale','🐋',15000,'special',42),
  ('dragon','Fire Dragon','🐉',20000,'special',43)
on conflict (id) do update set name = excluded.name, emoji = excluded.emoji, price = excluded.price, cat = excluded.cat, sort = excluded.sort;
