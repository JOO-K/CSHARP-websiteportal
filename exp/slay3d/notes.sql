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
