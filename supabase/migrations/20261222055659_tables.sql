-- Vouch: every table lives in the `app` schema, which the API does not expose.
-- Phones never read or write a table. They call the checked functions listed in the `api` migration.
create extension if not exists pgcrypto with schema extensions;

create schema if not exists app;
revoke all on schema app from public;

-- server-only values: the pepper for contact hashes, and the push endpoint
create table app.secrets (name text primary key, value text not null);
insert into app.secrets values ('pepper', encode(extensions.gen_random_bytes(32),'hex'));

create table app.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  first_name  text not null check (char_length(first_name) between 1 and 30),
  birthdate   date not null,
  gender      text check (gender in ('Woman','Man','Nonbinary','More')),
  show_me     text not null default 'Everyone' check (show_me in ('Women','Men','Everyone')),
  goal        text check (char_length(goal) <= 40),
  smoking     text not null default 'Never' check (smoking in ('Never','Socially','Often')),
  drinking    text not null default 'Never' check (drinking in ('Never','Socially','Often')),
  drugs       text not null default 'Never' check (drugs in ('Never','Socially','Often')),
  job         text check (char_length(job) <= 40),
  avatar      text,
  lat         numeric(6,2), lng numeric(6,2),          -- rounded to about half a mile on purpose
  tz          text not null default 'America/Los_Angeles',
  lo          int  not null default 18 check (lo >= 18),
  hi          int  not null default 99,
  miles       int  not null default 25 check (miles between 1 and 100),
  circle      text not null default 'First' check (circle in ('First','Only','Any')),
  dating      boolean not null default false,          -- false: here only to swipe for friends
  live_at     timestamptz,
  chosen_by   uuid references auth.users(id) on delete set null,
  paused      boolean not null default false,
  hide_known  boolean not null default false,          -- people in my contacts and I never see each other in a deck
  quiet       text[] not null default '{swipes}' check (quiet <@ array['chat','swipes','picks','texts','rings','holds']), -- notifications switched off
  premium_until timestamptz,
  hidden_at   timestamptz, banned_at timestamptz,      -- moderation
  phone_h     text, email_h text, ig_h text unique,
  feed_read   bigint not null default 0,
  created_at  timestamptz not null default now(), seen_at timestamptz not null default now(),
  check (hi >= lo)
);
create index on app.profiles (phone_h) where phone_h is not null;
create index on app.profiles (email_h) where email_h is not null;
create index on app.profiles (seen_at desc) where live_at is not null and not paused and hidden_at is null and banned_at is null;

-- the pool: ten pieces at most, photos and prompts together. pos is the place on the live profile.
create table app.pieces (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references app.profiles(id) on delete cascade,
  kind text not null check (kind in ('photo','prompt')),
  path text, caption text check (char_length(caption) <= 30),
  question text check (char_length(question) between 1 and 60),
  answer text check (char_length(answer) between 1 and 160),
  pos int, gone_at timestamptz, created_at timestamptz not null default now(),
  check ((kind='photo' and path is not null) or (kind='prompt' and question is not null and answer is not null))
);
create index on app.pieces (owner) where gone_at is null;
create index on app.pieces (path);

create table app.crew (
  dater uuid not null references app.profiles(id) on delete cascade,
  swiper uuid not null references app.profiles(id) on delete cascade,
  state text not null default 'invited' check (state in ('invited','active','declined','left','removed','done')),
  color int not null default 0,
  rel text check (char_length(rel) <= 30), years text check (char_length(years) <= 30),
  slice int not null default 5, next_slice int not null default 5,
  hold boolean not null default false, hold_hours int default 24 check (hold_hours in (12,24,72)),   -- null: never on its own
  mute boolean not null default false,
  guest boolean not null default false, ends_at timestamptz,
  feed_read bigint not null default 0, feed_from bigint not null default 0,
  joined_at timestamptz, created_at timestamptz not null default now(),
  primary key (dater, swiper), check (dater <> swiper)
);
create index on app.crew (swiper, state);

create table app.invites (
  code text primary key, dater uuid not null references app.profiles(id) on delete cascade,
  guest boolean not null default false, created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days', used_by uuid, used_at timestamptz
);
create index on app.invites (dater);

create table app.pitches (
  dater uuid not null references app.profiles(id) on delete cascade,
  swiper uuid not null references app.profiles(id) on delete cascade,
  pieces uuid[] not null, note text check (char_length(note) <= 120),
  created_at timestamptz not null default now(), primary key (dater, swiper)
);

-- what each head may still spend. kiss rows are per day, date rows per week.
create table app.budgets (
  dater uuid not null references app.profiles(id) on delete cascade,
  who uuid not null references app.profiles(id) on delete cascade,
  kind text not null check (kind in ('kiss','date')), period date not null,
  alloc int not null check (alloc >= 0), spent int not null default 0 check (spent >= 0),
  primary key (dater, kind, period, who), check (spent <= alloc)
);

create table app.feed (
  id bigint generated always as identity primary key,
  dater uuid not null references app.profiles(id) on delete cascade,
  who uuid references app.profiles(id) on delete set null,
  kind text not null check (kind in ('msg','stk','ev','card','edit','win','sys','vch','call','plan','askk')),
  target uuid references app.profiles(id) on delete cascade,
  piece uuid references app.pieces(id) on delete cascade,
  body text check (char_length(body) <= 600), data jsonb not null default '{}', state text not null default '',
  gone boolean not null default false, created_at timestamptz not null default now()
);
create index on app.feed (dater, id desc) where not gone;
create index on app.feed (target);

create table app.call_votes (
  feed_id bigint not null references app.feed(id) on delete cascade,
  who uuid not null references app.profiles(id) on delete cascade, yes boolean not null,
  created_at timestamptz not null default now(), primary key (feed_id, who)
);

create table app.swipes (
  id uuid primary key default gen_random_uuid(),
  dater uuid not null references app.profiles(id) on delete cascade,
  target uuid not null references app.profiles(id) on delete cascade,
  by_id uuid not null references app.profiles(id) on delete cascade,
  act text not null check (act in ('pass','kiss','date')),
  piece uuid references app.pieces(id) on delete set null,
  opener text check (char_length(opener) <= 300),
  state text not null default 'out' check (state in ('held','out','dumped','pulled')),
  payer uuid, period date, shown boolean not null default false,   -- shown: the dater voted in the open, on a card or call
  release_at timestamptz, nudged boolean not null default false, feed_id bigint, created_at timestamptz not null default now(),
  unique (dater, target, by_id), check (dater <> target)
);
create index on app.swipes (target, dater) where state='out' and act<>'pass';
create index on app.swipes (release_at) where state='held';
create index on app.swipes (dater, by_id, created_at desc);

create table app.matches (
  id uuid primary key default gen_random_uuid(),
  a uuid not null references app.profiles(id) on delete cascade,
  b uuid not null references app.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), ended_at timestamptz,
  unique (a,b), check (a < b)
);
-- each person has their own side: how it happened, and whether they have opened it
create table app.sides (
  match_id uuid not null references app.matches(id) on delete cascade,
  who uuid not null references app.profiles(id) on delete cascade,
  other uuid not null references app.profiles(id) on delete cascade,
  by_id uuid references app.profiles(id) on delete set null,
  act text not null, piece uuid references app.pieces(id) on delete set null, opener text,
  state text not null default 'new' check (state in ('new','hold','dumped','open')),
  shared boolean not null default false, read_id bigint not null default 0,
  primary key (match_id, who)
);
create index on app.sides (who, state);
create table app.messages (
  id bigint generated always as identity primary key,
  match_id uuid not null references app.matches(id) on delete cascade,
  who uuid references app.profiles(id) on delete set null,          -- null: a note from Vouch
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on app.messages (match_id, id desc);

-- real relationships. only keyed hashes of contacts are kept, never the numbers themselves.
create table app.contact_hashes (
  owner uuid not null references app.profiles(id) on delete cascade,
  src text not null check (src in ('contacts','ig')), h text not null, primary key (owner, src, h)
);
create index on app.contact_hashes (h);
create table app.links (
  a uuid not null references app.profiles(id) on delete cascade,
  b uuid not null references app.profiles(id) on delete cascade,
  src text not null check (src in ('contacts','ig','fb')), created_at timestamptz not null default now(),
  primary key (a,b,src), check (a < b)
);
create index on app.links (b);
create table app.vouches (
  id uuid primary key default gen_random_uuid(),
  subject uuid not null references app.profiles(id) on delete cascade,
  by_id uuid not null references app.profiles(id) on delete cascade,
  rel text not null check (char_length(rel) <= 30), years text check (char_length(years) <= 30),
  line text not null check (char_length(line) between 1 and 110),
  state text not null default 'waiting' check (state in ('waiting','ok','no')),
  created_at timestamptz not null default now(), unique (subject, by_id), check (subject <> by_id)
);
create table app.vouch_asks (
  dater uuid not null references app.profiles(id) on delete cascade,
  by_id uuid not null references app.profiles(id) on delete cascade,
  subject uuid not null references app.profiles(id) on delete cascade,
  state text not null default 'open', created_at timestamptz not null default now(),
  primary key (dater, by_id, subject)
);
create index on app.vouch_asks (by_id) where state='open';

create table app.blocks (
  who uuid not null references app.profiles(id) on delete cascade,
  other uuid not null references app.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (who, other)
);
create index on app.blocks (other);
create table app.reports (
  id bigint generated always as identity primary key,
  who uuid references auth.users(id) on delete set null, about uuid references auth.users(id) on delete set null,
  for_dater uuid, reason text not null, note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(), handled_at timestamptz
);
create index on app.reports (about);

create table app.plans (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references app.matches(id) on delete cascade,
  dater uuid not null references app.profiles(id) on delete cascade,
  starts_at timestamptz not null, check_at timestamptz not null,
  place text not null check (char_length(place) between 1 and 120), told uuid[] not null,
  state text not null default 'set' check (state in ('set','late','home')), created_at timestamptz not null default now(),
  unique (match_id, dater)   -- each of the two can tell their own friends, and neither hears about the other's
);
create index on app.plans (check_at) where state='set';

create table app.rings (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references app.matches(id) on delete cascade,
  from_id uuid not null references app.profiles(id) on delete cascade,
  to_id uuid not null references app.profiles(id) on delete cascade,
  state text not null default 'asked' check (state in ('asked','yes','later','no','over','done')),
  later_at timestamptz, yes_at timestamptz, started_at timestamptz,
  keep uuid[] not null default '{}', here uuid[] not null default '{}',
  created_at timestamptz not null default now(), expires_at timestamptz not null default now() + interval '48 hours'
);
create index on app.rings (match_id, created_at desc);

create table app.push_tokens (
  token text primary key, who uuid not null references app.profiles(id) on delete cascade, created_at timestamptz not null default now()
);
create index on app.push_tokens (who);
create table app.push_log (req bigint primary key, token text not null, created_at timestamptz not null default now());
create table app.rates (who uuid not null, what text not null, slot timestamptz not null, n int not null default 1, primary key (who, what, slot));

-- defence in depth: even if someone exposes the schema later, no row is readable
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname='app' loop
    execute format('alter table app.%I enable row level security', t);
    execute format('revoke all on app.%I from anon, authenticated', t);
  end loop;
end $$;
