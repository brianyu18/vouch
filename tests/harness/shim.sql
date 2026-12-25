-- A small stand-in for the parts of Supabase that Vouch's database leans on, for tests on a plain Postgres.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema extensions; create schema auth; create schema storage; create schema realtime;
grant usage on schema auth, storage, realtime, public to anon, authenticated, service_role;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, phone text unique, email_confirmed_at timestamptz, phone_confirmed_at timestamptz, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims',true)::jsonb->>'sub','')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner_id text, unique(bucket_id,name));
alter table storage.objects enable row level security;
grant select, insert, delete on storage.objects to authenticated;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:cardinality(string_to_array(name,'/'))-1] $$;
create table realtime.messages (id bigint generated always as identity, topic text, payload jsonb, event text, private boolean);
alter table realtime.messages enable row level security;
grant select, insert on realtime.messages to authenticated;
create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic',true),'') $$;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language plpgsql as $$
begin perform pg_notify('rt', jsonb_build_object('topic',topic,'event',event,'payload',payload)::text); end $$;

-- outgoing notifications: written down here instead of being sent
create schema net;
create table net.sent (id bigserial primary key, body jsonb);
create function net.http_post(url text, body jsonb) returns bigint language sql as $$ insert into net.sent(body) values (body) returning id $$;
