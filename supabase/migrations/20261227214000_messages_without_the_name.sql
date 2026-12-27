-- Four messages used to carry the app's name. They read the same without it, so a new name never touches the server.
-- The functions are the ones from the earlier migrations, with only those words changed.

create or replace function app.try_match(p_d uuid, p_t uuid) returns uuid language plpgsql security definer set search_path='' as $$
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
    perform app.push(s.dater,'Someone kissed back','Open the app to see who. Nothing is sent until you say so.','/picks','picks');
    if s.by_id<>s.dater and exists (select 1 from app.crew where dater=s.dater and swiper=s.by_id and state='active' and not mute) then
      perform app.ping(s.by_id,'results',s.dater::text);
      perform app.push(s.by_id, app.name(s.dater)||'’s crew','Your pick worked. It’s a match.','/crew/'||s.dater||'?tab=picks','picks');
    end if;
  end loop;
  return m;
end $$;

create or replace function app.save_basics(p_name text, p_birthdate date, p_gender text default null, p_show text default 'Everyone', p_tz text default null, p_dating boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := auth.uid(); u auth.users; p app.profiles;
begin
  if v is null then perform app.oops('Sign in first'); end if;
  if coalesce(trim(p_name),'')='' then perform app.oops('Add your first name'); end if;
  if p_birthdate is null or p_birthdate < date '1900-01-01' then perform app.oops('Add your date of birth'); end if;
  if p_birthdate > (now() at time zone 'Etc/GMT+12')::date - interval '18 years' then perform app.oops('This app is for people 18 and over'); end if;
  if p_tz is not null and not exists (select 1 from pg_catalog.pg_timezone_names where name=p_tz) then p_tz := null; end if;
  select * into p from app.profiles where id=v;
  if p.banned_at is not null then perform app.oops('This account is closed'); end if;
  -- a birthday can be set once: changing it later is a support question, not a setting
  if p.id is not null and p.birthdate<>p_birthdate then perform app.oops('Your date of birth is already set'); end if;
  select * into u from auth.users where id=v;
  insert into app.profiles(id,first_name,birthdate,gender,show_me,tz,dating,lo,hi,phone_h,email_h)
    values (v,trim(p_name),p_birthdate,p_gender,coalesce(p_show,'Everyone'),coalesce(p_tz,'America/Los_Angeles'),coalesce(p_dating,false),
      greatest(18,app.age(p_birthdate)-6), app.age(p_birthdate)+8,
      case when u.phone_confirmed_at is not null and u.phone<>'' then app.hash(regexp_replace(u.phone,'\D','','g')) end,
      case when u.email_confirmed_at is not null then app.hash(u.email) end)
    on conflict (id) do update set first_name=excluded.first_name, gender=coalesce(excluded.gender,app.profiles.gender), show_me=coalesce(p_show,app.profiles.show_me),
      tz=coalesce(p_tz,app.profiles.tz), dating=app.profiles.dating or excluded.dating, phone_h=excluded.phone_h, email_h=excluded.email_h;
  return jsonb_build_object('ok',true);
end $$;

create or replace function app.report(p_other uuid, p_reason text, p_note text default null, p_dater uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); n int;
begin
  perform app.limit_rate(v,'report',20,interval '1 day');
  if not exists (select 1 from app.profiles where id=p_other) or v=p_other then perform app.oops('They’re not here any more'); end if;
  insert into app.reports(who,about,reason,note,for_dater) values (v,p_other,left(p_reason,60),left(p_note,500),p_dater);
  perform app.block_person(p_other);
  -- three different people, or two for age: hidden until someone has looked
  select count(distinct who) into n from app.reports where about=p_other and handled_at is null;
  if n>=3 or (select count(distinct who) from app.reports where about=p_other and handled_at is null and reason='Under 18')>=2 then update app.profiles set hidden_at=coalesce(hidden_at,now()) where id=p_other; end if;
  return jsonb_build_object('ok',true);
end $$;

create or replace function app.got_going(p_new uuid) returns void language plpgsql security definer set search_path='' as $$
declare by_id uuid; n int := app.setting('invite_days');
begin
  update app.referrals set done_at=now() where new_id=p_new and done_at is null returning inviter into by_id;
  if by_id is null or n=0 then return; end if;
  perform 1 from app.profiles where id=by_id and banned_at is null for update; if not found then return; end if;
  if (select count(*) from app.gifts where who=by_id and why='invite' and created_at>now()-interval '1 year')>=app.setting('invite_most') then return; end if;
  perform app.give(by_id,'invite',n); perform app.ping(by_id,'premium','');
  -- no name: a link can be passed on, so the inviter may not know who this is
  perform app.push(by_id,'Your invite worked','Someone you invited got going, so you have more free premium.','/invite');
end $$;
