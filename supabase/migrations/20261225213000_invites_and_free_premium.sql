-- Free premium when someone starts, and a free stretch for whoever invited them.
-- Only the inviter is ever rewarded, and only once the new person does something in the app. The new person is
-- promised nothing for joining: both stores object to paying people to install.
-- Change the numbers any time, for example: update app.settings set value = 14 where name = 'start_days'. Zero switches one off.

create table app.settings (name text primary key, value int not null check (value >= 0), about text not null);
insert into app.settings values
  ('start_days', 30, 'free premium for a new dater, counted from the day they go live'),
  ('invite_days', 7, 'free premium for the inviter, for each new person who gets going'),
  ('invite_most', 26, 'how many of those one person can earn in a year');
create function app.setting(p text) returns int language sql stable security definer set search_path='' as $$ select coalesce((select value from app.settings where name=p),0) $$;

-- a scrambled note of every email and phone that has had an account, so leaving and coming back isn't "new" again.
-- once the account is deleted it points to nobody, and a year later it's gone.
create table app.been_here (h text primary key, who uuid, left_at timestamptz);
create index on app.been_here (who) where who is not null;
create index on app.been_here (left_at) where left_at is not null;

alter table app.profiles add column trial boolean not null default false;   -- new here, and the free start hasn't begun yet

create table app.codes (who uuid primary key references app.profiles(id) on delete cascade, code text not null unique);  -- one reusable code each, seven long. crew codes are eight.
create table app.referrals (
  new_id uuid primary key references app.profiles(id) on delete cascade,
  inviter uuid not null references app.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), done_at timestamptz, check (new_id <> inviter)
);
create index on app.referrals (inviter);
create table app.gifts (
  id bigint generated always as identity primary key, who uuid not null references app.profiles(id) on delete cascade,
  why text not null check (why in ('start','invite')), days int not null check (days > 0),
  created_at timestamptz not null default now(), used_at timestamptz           -- null: saved until they go live
);
create index on app.gifts (who);
alter table app.settings enable row level security; alter table app.been_here enable row level security; alter table app.codes enable row level security;
alter table app.referrals enable row level security; alter table app.gifts enable row level security;

-- premium is on while a new dater sets up, so they can ask five friends from the start. the clock starts when they go live.
create or replace function app.premium(p_d uuid) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select coalesce(premium_until > now(),false) or (trial and dating and live_at is null and app.setting('start_days')>0) from app.profiles where id=p_d), false) $$;

create function app.on_new_profile() returns trigger language plpgsql security definer set search_path='' as $$
declare u auth.users; e text; hs text[] := '{}'; n int;
begin
  select * into u from auth.users where id=new.id;
  if u.email is not null then
    -- jo+anything@ is jo@, and Gmail ignores dots
    e := lower(trim(u.email)); e := regexp_replace(split_part(e,'@',1),'\+.*$','')||'@'||split_part(e,'@',2);
    if e ~ '@(gmail|googlemail)\.com$' then e := replace(split_part(e,'@',1),'.','')||'@gmail.com'; end if;
    hs := hs||app.hash('been '||e);
  end if;
  if coalesce(u.phone,'')<>'' then hs := hs||app.hash('been '||regexp_replace(u.phone,'\D','','g')); end if;
  insert into app.been_here(h,who) select x,new.id from unnest(hs) x on conflict (h) do nothing;
  get diagnostics n = row_count;
  if n=cardinality(hs) and n>0 then update app.profiles set trial=true where id=new.id;
  else update app.been_here set who=new.id, left_at=null where h=any(hs); end if;
  return null;
end $$;
create trigger new_profile after insert on app.profiles for each row execute function app.on_new_profile();
create function app.on_gone_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin update app.been_here set who=null, left_at=now() where who=old.id; return null; end $$;
create trigger gone_profile after delete on app.profiles for each row execute function app.on_gone_profile();

-- a gift runs on after whatever is left. for someone who isn't live yet it waits.
create function app.give(p_who uuid, p_why text, p_days int) returns void language plpgsql security definer set search_path='' as $$
declare on_now boolean;
begin
  update app.profiles set premium_until=greatest(premium_until,now())+make_interval(days=>p_days) where id=p_who and live_at is not null;
  on_now := found;
  insert into app.gifts(who,why,days,used_at) values (p_who,p_why,p_days,case when on_now then now() end);
end $$;
create function app.on_live() returns trigger language plpgsql security definer set search_path='' as $$
declare n int := 0;
begin
  if new.trial and app.setting('start_days')>0 then insert into app.gifts(who,why,days) values (new.id,'start',app.setting('start_days')); end if;
  with used as (update app.gifts set used_at=now() where who=new.id and used_at is null returning days) select coalesce(sum(days),0) into n from used;
  new.trial := false;
  if n>0 then new.premium_until := greatest(new.premium_until,now())+make_interval(days=>n); end if;
  return new;
end $$;
create trigger live before update of live_at on app.profiles for each row when (old.live_at is null and new.live_at is not null) execute function app.on_live();

/* ---------- who invited whom ---------- */
-- counts only for someone new, in their first week, who isn't live yet. the first invite they use is the one that counts.
create function app.refer(p_new uuid, p_by uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  if p_new=p_by or app.blocked(p_new,p_by) then return; end if;
  insert into app.referrals(new_id,inviter) select id,p_by from app.profiles where id=p_new and trial and created_at>now()-interval '7 days' on conflict do nothing;
end $$;
-- the new person got going: went live, pitched a friend, or swiped
create function app.got_going(p_new uuid) returns void language plpgsql security definer set search_path='' as $$
declare by_id uuid; n int := app.setting('invite_days');
begin
  update app.referrals set done_at=now() where new_id=p_new and done_at is null returning inviter into by_id;
  if by_id is null or n=0 then return; end if;
  perform 1 from app.profiles where id=by_id and banned_at is null for update; if not found then return; end if;
  if (select count(*) from app.gifts where who=by_id and why='invite' and created_at>now()-interval '1 year')>=app.setting('invite_most') then return; end if;
  perform app.give(by_id,'invite',n); perform app.ping(by_id,'premium','');
  -- no name: a link can be passed on, so the inviter may not know who this is
  perform app.push(by_id,'Your invite worked','Someone you invited got going on Vouch, so you have more free premium.','/invite');
end $$;
create function app.on_act() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='invites' then perform app.refer(new.used_by,new.dater);
  elsif tg_table_name='swipes' then perform app.got_going(new.by_id);
  elsif tg_table_name='pitches' then perform app.got_going(new.swiper);
  else perform app.got_going(new.id); end if;
  return null;
end $$;
create trigger crew_code_used after update of used_by on app.invites for each row when (old.used_by is null and new.used_by is not null) execute function app.on_act();
create trigger swiped after insert on app.swipes for each row execute function app.on_act();
create trigger pitched after insert on app.pitches for each row execute function app.on_act();
create trigger went_live after update of live_at on app.profiles for each row when (old.live_at is null and new.live_at is not null) execute function app.on_act();

/* ---------- what the phone can ask ---------- */
create function app.my_invite() returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); p app.profiles; c text; b bytea; a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  select * into p from app.profiles where id=v; if p.id is null then perform app.oops('Add your name and date of birth first'); end if;
  loop
    select code into c from app.codes where who=v; exit when c is not null;
    b := extensions.gen_random_bytes(7); c := '';
    for i in 0..6 loop c := c||substr(a,1+get_byte(b,i)%31,1); end loop;
    insert into app.codes values (v,c) on conflict do nothing;
  end loop;
  return jsonb_build_object('code',c,'days',app.setting('invite_days'),'start',app.setting('start_days'),'setup',app.premium(v) and p.live_at is null,
    'until',case when p.premium_until>now() then p.premium_until end,'saved',(select coalesce(sum(days),0) from app.gifts where who=v and used_at is null),
    'joined',(select count(*) from app.referrals where inviter=v and done_at is not null),'coming',(select count(*) from app.referrals where inviter=v and done_at is null),
    'full',(select count(*) from app.gifts where who=v and why='invite' and created_at>now()-interval '1 year')>=app.setting('invite_most'));
end $$;
-- a personal code says hello and remembers who sent them. a crew code opens a seat, as before.
create function app.whose_code(p_code text) returns uuid language sql stable security definer set search_path='' as $$
  select c.who from app.codes c join app.profiles p on p.id=c.who where c.code=upper(regexp_replace(p_code,'[^A-Za-z0-9]','','g')) and p.banned_at is null and p.hidden_at is null $$;
create or replace function app.peek_invite(p_code text) returns jsonb language plpgsql security definer set search_path='' set jit=off as $$
declare i app.invites; w uuid;
begin
  if auth.uid() is null then perform app.oops('Sign in first'); end if;
  i := app.read_invite(p_code); w := app.whose_code(p_code);
  if w=auth.uid() then perform app.oops('That’s your own invite. Send it to a friend.'); end if;
  if coalesce(i.dater,w) is null or app.blocked(coalesce(i.dater,w),auth.uid()) then return jsonb_build_object('ok',false,'msg','That invite isn’t good any more. Ask for a new one.'); end if;
  if i.code is null then return jsonb_build_object('ok',true,'hello',true,'id',w,'name',app.name(w),'photo',app.face(w),'days',app.setting('invite_days')); end if;
  return jsonb_build_object('ok',true,'code',i.code,'id',i.dater,'name',app.name(i.dater),'photo',app.face(i.dater),'guest',i.guest);
end $$;
create function app.use_invite(p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); w uuid;
begin
  perform app.limit_rate(v,'code',20,interval '1 hour');
  w := app.whose_code(p_code); if w is not null then perform app.refer(v,w); end if;
  return jsonb_build_object('ok',true);
end $$;

revoke execute on all functions in schema app from public;
create function public.my_invite() returns jsonb language sql volatile security invoker set search_path='' as $$ select app.my_invite() $$;
create function public.use_invite(p_code text) returns jsonb language sql volatile security invoker set search_path='' as $$ select app.use_invite(p_code => p_code) $$;
revoke all on function public.my_invite(), public.use_invite(text) from public, anon;
grant execute on function public.my_invite(), public.use_invite(text), app.my_invite(), app.use_invite(text) to authenticated;
grant execute on function public.my_invite(), public.use_invite(text) to service_role;
alter function app.my_invite() set jit to off; alter function app.use_invite(text) set jit to off;

do $$ begin
  if exists (select 1 from pg_extension where extname='pg_cron') then
    perform cron.schedule('vouch-forget','17 9 * * *','delete from app.been_here where left_at < now() - interval ''1 year''');
  end if;
end $$;

-- deleting an account follows every one of these. without an index each is a walk through the whole table.
create index on app.budgets (who); create index on app.call_votes (who); create index on app.feed (who); create index on app.feed (piece) where piece is not null;
create index on app.matches (b); create index on app.messages (who); create index on app.pitches (swiper); create index on app.plans (dater);
create index on app.profiles (chosen_by) where chosen_by is not null; create index on app.reports (who); create index on app.rings (from_id); create index on app.rings (to_id);
create index on app.sides (by_id); create index on app.sides (other); create index on app.sides (piece) where piece is not null;
create index on app.swipes (by_id); create index on app.swipes (piece) where piece is not null; create index on app.vouch_asks (subject); create index on app.vouches (by_id);
