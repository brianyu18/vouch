-- The rules of Vouch, as helpers. None of these can be called from a phone.

create function app.oops(p text) returns void language plpgsql set search_path='' as $$
begin raise exception using errcode='P0001', message=p; end $$;

create function app.hash(p text) returns text language sql stable security definer set search_path='' as $$
  select encode(extensions.hmac(lower(trim(p)), (select value from app.secrets where name='pepper'), 'sha256'),'hex') $$;

create function app.age(p date) returns int language sql stable set search_path='' as $$ select extract(year from age(current_date, p))::int $$;

-- the signed-in person. closed accounts can do nothing at all.
create function app.me() returns uuid language plpgsql stable security definer set search_path='' as $$
declare v uuid := auth.uid();
begin
  if v is null then perform app.oops('Sign in first'); end if;
  if exists (select 1 from app.profiles where id=v and banned_at is not null) then perform app.oops('This account is closed'); end if;
  return v;
end $$;

-- at most p_max of p_what per p_every, per person
create function app.limit_rate(p_who uuid, p_what text, p_max int, p_every interval) returns void language plpgsql security definer set search_path='' as $$
declare v int; s timestamptz := to_timestamp(floor(extract(epoch from now())/extract(epoch from p_every))*extract(epoch from p_every));
begin
  insert into app.rates values (p_who,p_what,s,1) on conflict (who,what,slot) do update set n=app.rates.n+1 returning n into v;
  if v > p_max then perform app.oops('That’s a lot at once. Try again in a bit.'); end if;
end $$;

create function app.today(p_d uuid) returns date language sql stable security definer set search_path='' as $$
  select (now() at time zone tz)::date from app.profiles where id=p_d $$;
create function app.period(p_d uuid, p_kind text) returns date language sql stable security definer set search_path='' as $$
  select case p_kind when 'kiss' then app.today(p_d) else date_trunc('week', app.today(p_d))::date end $$;
create function app.premium(p_d uuid) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select premium_until > now() from app.profiles where id=p_d), false) $$;

create function app.swipers(p_d uuid) returns setof app.crew language sql stable security definer set search_path='' as $$
  select * from app.crew where dater=p_d and state='active' and (ends_at is null or ends_at > now()) order by joined_at $$;
create function app.in_crew(p_d uuid, p_u uuid) returns boolean language sql stable security definer set search_path='' as $$
  select p_d=p_u or exists (select 1 from app.crew where dater=p_d and swiper=p_u and state='active' and (ends_at is null or ends_at>now())) $$;
create function app.need_crew(p_d uuid, p_u uuid) returns void language plpgsql stable security definer set search_path='' as $$
begin if p_d is null or not app.in_crew(p_d,p_u) then perform app.oops('You’re not in this crew'); end if; end $$;
create function app.blocked(p_a uuid, p_b uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from app.blocks where (who=p_a and other=p_b) or (who=p_b and other=p_a)) $$;
create function app.seen(p_u uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from app.profiles where id=p_u and dating and live_at is not null and not paused and hidden_at is null and banned_at is null) $$;

create function app.lock_dater(p_d uuid) returns void language sql set search_path='' as $$ select pg_advisory_xact_lock(hashtextextended('d'||p_d,0)) $$;
create function app.lock_pair(p_a uuid, p_b uuid) returns void language sql set search_path='' as $$ select pg_advisory_xact_lock(hashtextextended('p'||least(p_a,p_b)||greatest(p_a,p_b),0)) $$;

/* ---------- telling phones ---------- */
create function app.ping(p_u uuid, p_kind text, p_ref text default '') returns void language plpgsql security definer set search_path='' as $$
begin perform realtime.send(jsonb_build_object('k',p_kind,'ref',p_ref), 'ping', 'user:'||p_u, true); end $$;
create function app.ping_crew(p_d uuid, p_kind text default 'crew') returns void language sql security definer set search_path='' as $$
  select app.ping(u, p_kind, p_d::text) from (select p_d u union select swiper from app.swipers(p_d)) x $$;

-- a push through Expo. nothing happens where the database can't make web calls, such as on a laptop.
-- p_kind is what someone can switch off in their settings. Date plans and crew changes have no kind, so they always arrive.
create function app.push(p_u uuid, p_title text, p_body text, p_go text default '/', p_kind text default '') returns void language plpgsql security definer set search_path='' as $$
declare t text; r bigint;
begin
  if to_regnamespace('net') is null or exists (select 1 from app.profiles where id=p_u and p_kind=any(quiet)) then return; end if;
  for t in select token from app.push_tokens where who=p_u loop
    execute 'select net.http_post(url:=$1, body:=$2)' into r using 'https://exp.host/--/api/v2/push/send',
      jsonb_build_object('to',t,'title',p_title,'body',p_body,'sound','default','data',jsonb_build_object('go',p_go));
    insert into app.push_log values (r,t) on conflict do nothing;
  end loop;
exception when others then raise warning 'push: %', sqlerrm;
end $$;
create function app.name(p_u uuid) returns text language sql stable security definer set search_path='' as $$ select first_name from app.profiles where id=p_u $$;

create function app.say(p_d uuid, p_who uuid, p_kind text, p_body text default null, p_target uuid default null, p_piece uuid default null, p_data jsonb default '{}', p_state text default '')
returns bigint language plpgsql security definer set search_path='' as $$
declare v bigint;
begin
  insert into app.feed(dater,who,kind,body,target,piece,data,state) values (p_d,p_who,p_kind,p_body,p_target,p_piece,p_data,p_state) returning id into v;
  if p_who=p_d then update app.profiles set feed_read=v where id=p_d; else update app.crew set feed_read=v where dater=p_d and swiper=p_who; end if;
  perform app.ping_crew(p_d);
  return v;
end $$;

/* ---------- budgets: 25 Kisses a day cut into slices, one Date a head each week ---------- */
create function app.roll(p_d uuid) returns void language plpgsql security definer set search_path='' as $$
declare day date := app.period(p_d,'kiss'); wk date := app.period(p_d,'date');
begin
  perform app.lock_dater(p_d);
  if not exists (select 1 from app.budgets where dater=p_d and kind='kiss' and period=day) then
    update app.crew set slice=next_slice where dater=p_d and state='active';
    insert into app.budgets(dater,who,kind,period,alloc) select p_d, swiper,'kiss',day,slice from app.swipers(p_d);
    insert into app.budgets(dater,who,kind,period,alloc) select p_d,p_d,'kiss',day, greatest(0,25-coalesce(sum(slice),0)) from app.swipers(p_d);
  end if;
  if not exists (select 1 from app.budgets where dater=p_d and kind='date' and period=wk) then
    insert into app.budgets(dater,who,kind,period,alloc) select p_d,u,'date',wk,1 from (select p_d u union select swiper from app.swipers(p_d) where not guest) x;
  end if;
end $$;
create function app.left_for(p_d uuid, p_u uuid, p_kind text) returns int language sql stable security definer set search_path='' as $$
  select coalesce((select alloc-spent from app.budgets where dater=p_d and who=p_u and kind=p_kind and period=app.period(p_d,p_kind)),0) $$;

-- who pays for a swipe. the dater can use anything the crew hasn't spent. null: nobody has one left.
create function app.pay(p_d uuid, p_by uuid, p_act text) returns uuid language plpgsql security definer set search_path='' as $$
declare v uuid;
begin
  if p_act='kiss' and app.premium(p_d) then return p_by; end if;
  perform app.roll(p_d);
  select who into v from app.budgets where dater=p_d and kind=p_act and period=app.period(p_d,p_act) and alloc>spent and (who=p_by or p_by=p_d)
    order by (who=p_by) desc, alloc-spent desc limit 1;
  if v is not null then update app.budgets set spent=spent+1 where dater=p_d and kind=p_act and period=app.period(p_d,p_act) and who=v; end if;
  return v;
end $$;

/* ---------- who fits whom ---------- */
create function app.wants(p_show text, p_gender text) returns boolean language sql immutable set search_path='' as $$
  select p_show='Everyone' or (p_show='Women' and p_gender='Woman') or (p_show='Men' and p_gender='Man') $$;
create function app.miles_between(a app.profiles, b app.profiles) returns int language sql immutable set search_path='' as $$
  select case when a.lat is null or b.lat is null then null else greatest(1, round(3959*2*asin(least(1,sqrt(
    power(sin(radians((b.lat-a.lat)::float8)/2),2)+cos(radians(a.lat::float8))*cos(radians(b.lat::float8))*power(sin(radians((b.lng-a.lng)::float8)/2),2)))))::int) end $$;

/* ---------- real relationships ---------- */
-- everyone p_u is really connected to: contacts and socials that match both ways, and crews
create function app.knows(p_u uuid) returns table(other uuid, src text) language sql stable security definer set search_path='' as $$
  select l.b, l.src from app.links l where l.a=p_u union all select l.a, l.src from app.links l where l.b=p_u
  union all select c.swiper,'crew' from app.crew c where c.dater=p_u and c.state='active' and not c.guest
  union all select c.dater,'crew' from app.crew c where c.swiper=p_u and c.state='active' and not c.guest $$;
create function app.linked(p_a uuid, p_b uuid) returns text language sql stable security definer set search_path='' as $$
  select src from app.knows(p_a) where other=p_b order by (src='crew') desc, src limit 1 $$;
-- everyone within reach of a dater: straight, through one friend, or through a crew member's friend
create function app.reach(p_d uuid) returns table(id uuid, hops int) language sql stable security definer set search_path='' as $$
  with k1 as (select distinct other from app.knows(p_d)),
       k2 as (select distinct k.other from k1, app.knows(k1.other) k),
       c2 as (select distinct k.other from app.swipers(p_d) c, app.knows(c.swiper) k where not c.guest),
       k3 as (select distinct k.other from c2, app.knows(c2.other) k)
  select o, min(h) from (select other o,1 h from k1 union all select other,2 from k2 union all select other,3 from k3) x where o<>p_d group by o $$;
-- the shortest string of people from a dater to someone, crew members first
create function app.path(p_d uuid, p_t uuid) returns uuid[] language plpgsql stable security definer set search_path='' as $$
declare x uuid; y uuid;
begin
  if app.linked(p_d,p_t) is not null then return array[p_d,p_t]; end if;
  select k.other into x from app.knows(p_d) k join app.knows(p_t) t on t.other=k.other
    where not app.blocked(k.other,p_d) and not app.blocked(k.other,p_t)
    order by (k.src='crew') desc, exists(select 1 from app.vouches v where v.subject=p_t and v.by_id=k.other and v.state='ok') desc, k.other limit 1;
  if x is not null then return array[p_d,x,p_t]; end if;
  select c.swiper, k.other into x,y from app.swipers(p_d) c, app.knows(c.swiper) k, app.knows(p_t) t
    where not c.guest and k.other=t.other and k.other not in (p_d,p_t) and not app.blocked(k.other,p_d) and not app.blocked(k.other,p_t)
    order by exists(select 1 from app.vouches v where v.subject=p_t and v.by_id=k.other and v.state='ok') desc, c.joined_at, k.other limit 1;
  if x is not null then return array[p_d,x,y,p_t]; end if;
  return null;
end $$;

-- both people must have each other before a link exists
create function app.relink(p_u uuid, p_src text) returns int language plpgsql security definer set search_path='' as $$
declare n int; m app.profiles;
begin
  select * into m from app.profiles where id=p_u;
  delete from app.links where src=p_src and (a=p_u or b=p_u);
  insert into app.links(a,b,src)
    select distinct least(p_u,o.id), greatest(p_u,o.id), p_src
    from app.contact_hashes c join app.profiles o on (case p_src when 'ig' then o.ig_h=c.h else c.h in (o.phone_h,o.email_h) end)
    where c.owner=p_u and c.src=p_src and o.id<>p_u and o.banned_at is null
      and exists (select 1 from app.contact_hashes r where r.owner=o.id and r.src=p_src and (case p_src when 'ig' then r.h=m.ig_h else r.h in (m.phone_h,m.email_h) end))
    on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

/* ---------- matching ---------- */
-- the strongest like from one side to another, unless that dater has passed
create function app.like_from(p_d uuid, p_t uuid) returns app.swipes language sql stable security definer set search_path='' as $$
  select s.* from app.swipes s where s.dater=p_d and s.target=p_t and s.state='out' and s.act<>'pass'
    and not exists (select 1 from app.swipes x where x.dater=p_d and x.target=p_t and x.by_id=p_d and x.act='pass')
  order by (s.act='date') desc, s.created_at limit 1 $$;

create function app.try_match(p_d uuid, p_t uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare s1 app.swipes; s2 app.swipes; m uuid; s app.swipes;
begin
  perform app.lock_pair(p_d,p_t);
  if app.blocked(p_d,p_t) or not app.seen(p_d) or not app.seen(p_t) then return null; end if;
  s1 := app.like_from(p_d,p_t); s2 := app.like_from(p_t,p_d);
  if s1.id is null or s2.id is null then return null; end if;
  insert into app.matches(a,b) values (least(p_d,p_t),greatest(p_d,p_t)) on conflict do nothing returning id into m;
  if m is null then return null; end if;
  foreach s in array array[s1,s2] loop
    insert into app.sides(match_id,who,other,by_id,act,piece,opener) values (m,s.dater,s.target,s.by_id,s.act,s.piece,nullif(trim(s.opener),''));
    update app.swipes set state='dumped' where dater=s.dater and target=s.target and state='held';
    update app.feed set state='off' where dater=s.dater and target=s.target and kind='call' and state='open';
    perform app.ping(s.dater,'match',m::text);
    perform app.push(s.dater,'Someone kissed back','Open Vouch to see who. Nothing is sent until you say so.','/picks','picks');
    if s.by_id<>s.dater and exists (select 1 from app.crew where dater=s.dater and swiper=s.by_id and state='active' and not mute) then
      perform app.ping(s.by_id,'results',s.dater::text);
      perform app.push(s.by_id, app.name(s.dater)||'’s crew','Your pick worked. It’s a match.','/crew/'||s.dater||'?tab=picks','picks');
    end if;
  end loop;
  return m;
end $$;

-- the dater said no: anything the crew sent to this person comes back before it turns into something
create function app.pull_back(p_d uuid, p_t uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  update app.swipes set state=case state when 'held' then 'dumped' else 'pulled' end where dater=p_d and target=p_t and by_id<>p_d and act<>'pass' and state in ('held','out');
  update app.feed set state='off' where dater=p_d and target=p_t and kind='call' and state='open';
end $$;

create function app.record_swipe(p_d uuid, p_by uuid, p_t uuid, p_act text, p_piece uuid default null, p_opener text default null, p_shown boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d app.profiles; t app.profiles; c app.crew; v_payer uuid; v_id uuid; v_held boolean := false; v_feed bigint;
begin
  perform app.need_crew(p_d,p_by); perform app.lock_dater(p_d);
  select * into d from app.profiles where id=p_d; select * into t from app.profiles where id=p_t;
  if p_act not in ('pass','kiss','date') then perform app.oops('Unknown swipe'); end if;
  if d.live_at is null or not d.dating then perform app.oops('This profile isn’t live yet'); end if;
  if d.hidden_at is not null then perform app.oops('This profile is on hold while we look into a report'); end if;
  if p_t in (p_d,p_by) or not app.seen(p_t) or app.blocked(p_d,p_t) or app.blocked(p_by,p_t) then perform app.oops('They’re not available any more'); end if;
  if not (app.wants(d.show_me,t.gender) and app.wants(t.show_me,d.gender)) then perform app.oops('They’re not available any more'); end if;
  if exists (select 1 from app.matches where a=least(p_d,p_t) and b=greatest(p_d,p_t)) then perform app.oops('Already a match'); end if;
  if exists (select 1 from app.swipes where dater=p_d and target=p_t and by_id=p_by and state<>'pulled') then perform app.oops('You already swiped on '||t.first_name); end if;
  if p_by<>p_d and exists (select 1 from app.swipes where dater=p_d and target=p_t and by_id=p_d and act='pass') then perform app.oops(d.first_name||' passed on them'); end if;
  if p_piece is not null and not exists (select 1 from app.pieces where id=p_piece and owner=p_t and pos is not null and gone_at is null) then p_piece := null; end if;
  if p_act<>'pass' then
    v_payer := app.pay(p_d,p_by,p_act);
    if v_payer is null then
      perform app.oops(case when p_act='date' then case when p_by=p_d then 'No Dates left this week' else 'Your Date is spent. '||d.first_name||' can hand you another.' end
        else case when p_by=p_d then 'No Kisses left today' else 'You’re out of Kisses today' end end);
    end if;
    if p_by<>p_d then select * into c from app.crew where dater=p_d and swiper=p_by; v_held := c.hold; end if;
  end if;
  delete from app.swipes where dater=p_d and target=p_t and by_id=p_by;
  insert into app.swipes(dater,target,by_id,act,piece,opener,state,payer,period,shown,release_at)
    values (p_d,p_t,p_by,p_act,p_piece,nullif(trim(p_opener),''),case when v_held then 'held' else 'out' end,
      case when p_act='pass' or (p_act='kiss' and app.premium(p_d)) then null else v_payer end, case when p_act<>'pass' then app.period(p_d,p_act) end, p_shown,
      case when v_held and c.hold_hours is not null then now()+make_interval(hours=>c.hold_hours) end) returning id into v_id;
  if p_act='pass' then
    if p_by=p_d then perform app.pull_back(p_d,p_t); end if;
  elsif v_held then
    perform app.ping(p_d,'held',''); 
  else
    if p_by<>p_d then
      v_feed := app.say(p_d,p_by,'ev',null,p_t,p_piece,jsonb_build_object('act',p_act));
      perform app.push(u,app.name(p_d)||'’s crew',app.name(p_by)||case p_act when 'date' then ' picked a Date with ' else ' kissed ' end||app.name(p_t),case when u=p_d then '/crew' else '/crew/'||p_d end,'swipes')
        from (select p_d u union all select swiper from app.swipers(p_d)) x where u<>p_by;
      update app.swipes set feed_id=v_feed where id=v_id;
    end if;
    update app.feed set state='sent' where dater=p_d and target=p_t and kind='call' and state='open';
    perform app.try_match(p_d,p_t);
  end if;
  perform app.ping_crew(p_d);
  return jsonb_build_object('ok',true,'held',v_held,'paid_by',case when v_payer is distinct from p_by then app.name(v_payer) end);
end $$;

create function app.release(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare s app.swipes; f bigint;
begin
  select * into s from app.swipes where id=p_id; perform app.lock_dater(s.dater);
  update app.swipes set state='out', release_at=null where id=p_id and state='held' returning * into s;
  if s.id is null then return; end if;
  f := app.say(s.dater,s.by_id,'ev',null,s.target,s.piece,jsonb_build_object('act',s.act));
  update app.swipes set feed_id=f where id=p_id;
  perform app.try_match(s.dater,s.target);
end $$;

-- crew's call: enough friends said Kiss, so one shared Kiss goes out
create function app.settle(p_feed bigint) returns void language plpgsql security definer set search_path='' as $$
declare f app.feed; v_payer uuid; w uuid; first boolean := true;
begin
  select * into f from app.feed where id=p_feed; perform app.lock_dater(f.dater);
  v_payer := coalesce(app.pay(f.dater,f.who,'kiss'), app.pay(f.dater,f.dater,'kiss'));
  if v_payer is null then perform app.oops('Everyone’s out of Kisses today'); end if;
  for w in select who from app.call_votes where feed_id=p_feed and yes order by created_at loop
    insert into app.swipes(dater,target,by_id,act,state,payer,period,shown,feed_id) values (f.dater,f.target,w,'kiss','out',case when first and not app.premium(f.dater) then v_payer end,app.period(f.dater,'kiss'),true,null)
      on conflict (dater,target,by_id) do update set act='kiss', state='out', release_at=null where app.swipes.act='pass' or app.swipes.state in ('held','pulled');
    first := false;
  end loop;
  update app.feed set state='sent' where id=p_feed;
  perform app.try_match(f.dater,f.target); perform app.ping_crew(f.dater);
end $$;

/* ---------- the clock: runs every minute ---------- */
create function app.tick() returns void language plpgsql security definer set search_path='' as $$
declare r record; w uuid;
begin
  for r in select id from app.swipes where state='held' and release_at<=now() order by id limit 500 loop
    begin perform app.release(r.id); exception when others then raise warning 'release %: %', r.id, sqlerrm; end;
  end loop;
  for r in update app.swipes set nudged=true where state='held' and not nudged and release_at between now() and now()+interval '1 hour' returning * loop
    perform app.push(r.dater,app.name(r.by_id)||'’s pick goes out soon','You have an hour to look at it first.','/held','holds');
  end loop;
  for r in update app.plans set state='late' where state='set' and check_at<=now() returning * loop
    perform app.push(r.dater,'Home yet?','Tap to tell your crew you’re home safe.','/plan/'||r.match_id); perform app.ping(r.dater,'plan','');
    foreach w in array r.told loop if app.in_crew(r.dater,w) then
      perform app.push(w,app.name(r.dater)||' hasn’t checked in yet','They said they’d be home by now. Maybe send a text.','/crew/'||r.dater); perform app.ping(w,'crew',r.dater::text); end if; end loop;
  end loop;
  update app.rings set state='over' where state in ('asked','later','yes') and expires_at<=now();
  for r in update app.crew set state='done' where state='active' and ends_at<=now() returning * loop
    perform app.close_seat(r.dater,r.swiper); perform app.say(r.dater,null,'sys',app.name(r.swiper)||'’s guest pass ended');
  end loop;
  delete from app.rates where slot < now()-interval '2 days';
  delete from app.feed where gone and created_at < now()-interval '30 days';
  if to_regclass('net._http_response') is not null then
    execute $q$ delete from app.push_tokens t using app.push_log l, net._http_response h where h.id=l.req and t.token=l.token and h.content like '%DeviceNotRegistered%' $q$;
  end if;
  delete from app.push_log where created_at < now()-interval '1 day';
end $$;

-- someone leaves a crew: what they had goes back to the dater, their waiting picks never go out
create function app.close_seat(p_d uuid, p_u uuid) returns void language plpgsql security definer set search_path='' as $$
declare n int;
begin
  perform app.roll(p_d);
  update app.swipes set state='dumped' where dater=p_d and by_id=p_u and state='held';
  update app.feed set state='gone', gone=true where dater=p_d and who=p_u and kind='edit' and state='open';
  update app.feed set state='off' where dater=p_d and who=p_u and kind in ('call','askk') and state='open';
  select alloc-spent into n from app.budgets where dater=p_d and who=p_u and kind='kiss' and period=app.period(p_d,'kiss');
  if n>0 then
    update app.budgets set alloc=spent where dater=p_d and who=p_u and kind='kiss' and period=app.period(p_d,'kiss');
    update app.budgets set alloc=alloc+n where dater=p_d and who=p_d and kind='kiss' and period=app.period(p_d,'kiss');
  end if;
  update app.budgets set alloc=spent where dater=p_d and who=p_u and kind='date' and period=app.period(p_d,'date');
  delete from app.vouch_asks where dater=p_d and by_id=p_u;
end $$;
