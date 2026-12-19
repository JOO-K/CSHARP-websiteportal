-- THE NOTES ARCHIVE for the Slayyyter room (exp/slay3d/src/play.js, ARCHIVE).
-- Run this once in the Supabase project's SQL editor. After that, every note anyone sticks up is kept here
-- and shown to everyone (the newest 256). Anyone may read and add; nobody can change or delete from the page.
create table if not exists public.slay_notes (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  t text not null check (char_length(t) between 1 and 70),          -- the words
  c smallint not null default 0 check (c between 0 and 3),          -- paper colour
  p real[] not null check (array_length(p, 1) = 3),                 -- where it is stuck (metres)
  n real[] not null check (array_length(n, 1) = 3),                 -- the surface's facing direction
  u real[] not null check (array_length(u, 1) = 3)                  -- which way is up on the note
);
alter table public.slay_notes enable row level security;
create policy "anyone can read notes" on public.slay_notes for select to anon, authenticated using (true);
create policy "anyone can add a note" on public.slay_notes for insert to anon, authenticated with check (true);
grant select, insert on public.slay_notes to anon, authenticated;
-- To take a note down (moderation): delete from public.slay_notes where id = <id>;

-- THE ARCADE HIGH SCORES (exp/slay3d/src/scores.js). Run this too; same idea: anyone may read and add, nobody can
-- change or delete from the page. game = 'blackjack' (score in cents) or 'shooter' (points).
create table if not exists public.slay_scores (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  game text not null check (game in ('blackjack', 'shooter')),
  name text not null check (name ~ '^[A-Z]{1,6}$'),
  score integer not null check (score >= 0)
);
create index if not exists slay_scores_top on public.slay_scores (game, score desc);
alter table public.slay_scores enable row level security;
create policy "anyone can read scores" on public.slay_scores for select to anon, authenticated using (true);
create policy "anyone can add a score" on public.slay_scores for insert to anon, authenticated with check (true);
grant select, insert on public.slay_scores to anon, authenticated;

-- THE DATING PROFILES (exp/slay3d/src/play.js, PROFILES; made at the camera in the alley, booth.js). Run this too.
-- Each row is one small print: a 384 x 480 JPEG (the visitor's webcam photo with the caption on it) and where it is stuck.
-- Anyone may read and add; nobody can change or delete from the page. The page shows the newest 32.
-- THESE ARE PHOTOS OF REAL PEOPLE, PUBLIC TO EVERY VISITOR: check this table and take things down.
create table if not exists public.slay_profiles (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  img text not null check (char_length(img) < 90000 and img ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),
  name text not null default '' check (char_length(name) <= 14),
  age smallint check (age between 18 and 160),                       -- what they typed at the camera; the laptop's Singles page reads these
  job text not null default '' check (char_length(job) <= 26),
  likes text not null default '' check (char_length(likes) <= 60),
  p real[] not null check (array_length(p, 1) = 3),
  n real[] not null check (array_length(n, 1) = 3),
  u real[] not null check (array_length(u, 1) = 3)
);
-- If the table was made before age / job / likes existed, these three lines add them (harmless otherwise):
alter table public.slay_profiles add column if not exists age smallint check (age between 18 and 160);
alter table public.slay_profiles add column if not exists job text not null default '' check (char_length(job) <= 26);
alter table public.slay_profiles add column if not exists likes text not null default '' check (char_length(likes) <= 60);
alter table public.slay_profiles enable row level security;
create policy "anyone can read profiles" on public.slay_profiles for select to anon, authenticated using (true);
create policy "anyone can add a profile" on public.slay_profiles for insert to anon, authenticated with check (true);
grant select, insert on public.slay_profiles to anon, authenticated;
-- To take one down (moderation): delete from public.slay_profiles where id = <id>;

-- TAKING A PROFILE DOWN FROM THE ROOM (the laptop's Singles page > a visitor's post > "remove this post").
-- Run this part once. FIRST change the password on the "insert" line to one of your own; to change it later, run that one line again.
-- The page never sees the password list: it sends what was typed and the database answers yes or no (a wrong guess waits a second).
create table if not exists public.slay_admin (k text primary key, hash text not null);
alter table public.slay_admin enable row level security;      -- no policies on purpose: nobody can read it from the page
insert into public.slay_admin (k, hash) values ('mod', encode(sha256(convert_to('CHANGE-THIS-PASSWORD', 'UTF8')), 'hex'))
  on conflict (k) do update set hash = excluded.hash;
create or replace function public.slay_profile_delete(pid bigint, pass text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from slay_admin where k = 'mod' and hash = encode(sha256(convert_to(coalesce(pass, ''), 'UTF8')), 'hex')) then
    perform pg_sleep(1); return false;
  end if;
  delete from slay_profiles where id = pid;
  return true;
end $$;
revoke all on function public.slay_profile_delete(bigint, text) from public;
grant execute on function public.slay_profile_delete(bigint, text) to anon, authenticated;
