-- What a phone may ask for. Each function works out who is asking, checks it's allowed, then does one thing.

/* ---------- signing up ---------- */
create function app.save_basics(p_name text, p_birthdate date, p_gender text default null, p_show text default 'Everyone', p_tz text default null, p_dating boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := auth.uid(); u auth.users; p app.profiles;
begin
  if v is null then perform app.oops('Sign in first'); end if;
  if coalesce(trim(p_name),'')='' then perform app.oops('Add your first name'); end if;
  if p_birthdate is null or p_birthdate < date '1900-01-01' then perform app.oops('Add your date of birth'); end if;
  if p_birthdate > (now() at time zone 'Etc/GMT+12')::date - interval '18 years' then perform app.oops('Vouch is for people 18 and over'); end if;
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

create function app.save_about(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  update app.profiles set
    goal=coalesce(p->>'goal',goal), smoking=coalesce(p->>'smoking',smoking), drinking=coalesce(p->>'drinking',drinking), drugs=coalesce(p->>'drugs',drugs),
    job=case when p?'job' then nullif(trim(p->>'job'),'') else job end, gender=coalesce(p->>'gender',gender), show_me=coalesce(p->>'show_me',show_me),
    lo=coalesce((p->>'lo')::int,lo), hi=coalesce((p->>'hi')::int,hi), miles=coalesce((p->>'miles')::int,miles), circle=coalesce(p->>'circle',circle),
    paused=coalesce((p->>'paused')::boolean,paused), hide_known=coalesce((p->>'hide_known')::boolean,hide_known), quiet=case when p?'quiet' then array(select jsonb_array_elements_text(p->'quiet')) else quiet end, dating=dating or coalesce((p->>'dating')::boolean,false)
  where id=v;
  perform app.ping_crew(v);
  return jsonb_build_object('ok',true);
exception when check_violation then perform app.oops('That doesn’t look right'); return null;
end $$;

create function app.save_place(p_lat float8, p_lng float8) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if p_lat not between -90 and 90 or p_lng not between -180 and 180 then perform app.oops('That place doesn’t look right'); end if;
  update app.profiles set lat=round(p_lat::numeric,2), lng=round(p_lng::numeric,2) where id=app.me();
  return jsonb_build_object('ok',true);
end $$;

create function app.save_avatar(p_path text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  if p_path not like v||'/%' then perform app.oops('That photo isn’t yours'); end if;
  update app.profiles set avatar=p_path where id=v; return jsonb_build_object('ok',true);
end $$;

create function app.save_push(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  if p_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,80}\]$' then perform app.oops('Unknown device'); end if;
  insert into app.push_tokens(token,who) values (p_token,v) on conflict (token) do update set who=v;
  return jsonb_build_object('ok',true);
end $$;
create function app.drop_push(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
begin delete from app.push_tokens where token=p_token and who=app.me(); return jsonb_build_object('ok',true); end $$;

create function app.delete_me() returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); c record;
begin
  for c in select dater from app.crew where swiper=v and state='active' loop perform app.close_seat(c.dater,v); perform app.say(c.dater,null,'sys',app.name(v)||' left the crew'); end loop;
  -- the friends and matches left behind see it right away
  perform app.ping(swiper,'crew',v::text) from app.swipers(v);
  perform app.ping(case when a=v then b else a end,'match','') from app.matches where v in (a,b) and ended_at is null;
  delete from auth.users where id=v;
  return jsonb_build_object('ok',true);
end $$;

/* ---------- the ten pieces ---------- */
create function app.renumber(p_u uuid) returns void language sql security definer set search_path='' as $$
  update app.pieces p set pos=x.n from (select id, row_number() over (order by pos)::int n from app.pieces where owner=p_u and gone_at is null and pos is not null) x where p.id=x.id and p.pos is distinct from x.n $$;
create function app.check_live(p_u uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  if exists (select 1 from app.profiles where id=p_u and live_at is not null) then
    if (select count(*) from app.pieces where owner=p_u and gone_at is null and pos is not null)<3 then perform app.oops('Keep at least three pieces up'); end if;
    if not exists (select 1 from app.pieces where owner=p_u and gone_at is null and pos is not null and kind='photo') then perform app.oops('Keep at least one photo up'); end if;
  end if;
  perform app.renumber(p_u); perform app.ping_crew(p_u);
end $$;
create function app.add_piece(p_kind text, p_path text default null, p_question text default null, p_answer text default null, p_caption text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); i uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('q'||v,0));
  if (select count(*) from app.pieces where owner=v and gone_at is null)>=10 then perform app.oops('That’s all ten. Delete one first.'); end if;
  if p_kind='photo' then
    if p_path is null or p_path not like v||'/%' then perform app.oops('That photo isn’t yours'); end if;
    insert into app.pieces(owner,kind,path,caption) values (v,'photo',p_path,nullif(trim(p_caption),'')) returning id into i;
  else
    if coalesce(trim(p_question),'')='' then perform app.oops('Give your prompt a title'); end if;
    if coalesce(trim(p_answer),'')='' then perform app.oops('Write the answer first'); end if;
    insert into app.pieces(owner,kind,question,answer) values (v,'prompt',trim(p_question),trim(p_answer)) returning id into i;
  end if;
  perform app.ping_crew(v);
  return jsonb_build_object('ok',true,'id',i);
end $$;
create function app.edit_piece(p_id uuid, p_text text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  update app.pieces set answer=case kind when 'prompt' then coalesce(nullif(trim(p_text),''),answer) end, caption=case kind when 'photo' then nullif(trim(p_text),'') end where id=p_id and owner=v and gone_at is null;
  if not found then perform app.oops('That piece is gone'); end if;
  perform app.ping_crew(v); return jsonb_build_object('ok',true);
end $$;
create function app.drop_piece(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  update app.pieces set gone_at=now(), pos=null where id=p_id and owner=v and gone_at is null;
  if not found then perform app.oops('That piece is gone'); end if;
  update app.feed set gone=true, state='gone' where dater=v and kind='edit' and piece=p_id and state='open';
  perform app.check_live(v); return jsonb_build_object('ok',true);
end $$;
-- the whole order of the live profile, in one go
create function app.set_profile(p_ids uuid[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  update app.pieces set pos=null where owner=v;
  update app.pieces p set pos=x.n from unnest(p_ids) with ordinality x(id,n) where p.id=x.id and p.owner=v and p.gone_at is null;
  perform app.check_live(v); return jsonb_build_object('ok',true);
end $$;
create function app.go_live(p_pitch uuid default null, p_ids uuid[] default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); ids uuid[] := p_ids; p app.profiles;
begin
  select * into p from app.profiles where id=v;
  if p.gender is null then perform app.oops('Finish the basics first'); end if;
  if p_pitch is not null then
    select pieces into ids from app.pitches where dater=v and swiper=p_pitch;
    if ids is null then perform app.oops('That pitch isn’t in yet'); end if;
  end if;
  update app.pieces set pos=null where owner=v;
  update app.pieces q set pos=x.n from unnest(ids) with ordinality x(id,n) where q.id=x.id and q.owner=v and q.gone_at is null;
  update app.profiles set live_at=coalesce(live_at,now()), dating=true, chosen_by=p_pitch where id=v;
  perform app.check_live(v); perform app.roll(v);
  if p.live_at is null then
    perform app.push(c.swiper, p.first_name||' is live', case when c.swiper=p_pitch then 'They picked your version. Start swiping.' else 'You can start swiping for them now.' end, '/crew/'||v) from app.swipers(v) c;
  end if;
  return jsonb_build_object('ok',true);
end $$;

create function app.send_pitch(p_dater uuid, p_ids uuid[], p_note text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); n int;
begin
  perform app.need_crew(p_dater,v);
  if v=p_dater then perform app.oops('Friends pitch, you pick'); end if;
  if exists (select 1 from app.profiles where id=p_dater and live_at is not null) then perform app.oops(app.name(p_dater)||' is already live. Suggest an edit instead.'); end if;
  select count(*) into n from app.pieces where id=any(p_ids) and owner=p_dater and gone_at is null;
  if n<>cardinality(p_ids) or n<4 or n>7 then perform app.oops('Pick four to seven pieces'); end if;
  if not exists (select 1 from app.pieces where id=any(p_ids) and kind='photo') then perform app.oops('Add at least one photo'); end if;
  insert into app.pitches(dater,swiper,pieces,note) values (p_dater,v,p_ids,nullif(trim(p_note),'')) on conflict (dater,swiper) do update set pieces=excluded.pieces, note=excluded.note, created_at=now();
  perform app.ping(p_dater,'pitch',v::text); perform app.push(p_dater,app.name(v)||'’s pitch is in','See how they’d show you off.','/onboarding/pitches');
  return jsonb_build_object('ok',true);
end $$;

/* ---------- the crew ---------- */
create function app.max_crew(p_d uuid) returns int language sql stable security definer set search_path='' as $$ select case when app.premium(p_d) then 5 else 3 end $$;
create function app.seat(p_d uuid, p_u uuid, p_guest boolean, p_rel text, p_years text) returns void language plpgsql security definer set search_path='' as $$
declare c int; s int; f bigint;
begin
  perform app.roll(p_d);
  if not p_guest and (select count(*) from app.swipers(p_d) where not guest)>=app.max_crew(p_d) then perform app.oops(app.name(p_d)||'’s crew is full'); end if;
  select min(x) into c from generate_series(0,9) x where not exists (select 1 from app.swipers(p_d) m where m.color=x and m.swiper<>p_u);
  s := least(5, greatest(0, 25-coalesce((select sum(next_slice) from app.swipers(p_d) where swiper<>p_u),0)::int));
  select coalesce(max(id),0) into f from app.feed where dater=p_d;
  insert into app.crew(dater,swiper,state,color,rel,years,slice,next_slice,guest,ends_at,joined_at,feed_read,feed_from)
    values (p_d,p_u,'active',c,p_rel,p_years,s,s,p_guest,case when p_guest then now()+interval '3 hours' end,now(),f,case when p_guest then f else 0 end)
    on conflict (dater,swiper) do update set state='active', color=excluded.color, rel=coalesce(excluded.rel,app.crew.rel), years=coalesce(excluded.years,app.crew.years), slice=s, next_slice=s,
      guest=excluded.guest, ends_at=excluded.ends_at, joined_at=now(), feed_read=f, hold=false, hold_hours=24, mute=false;
  -- today's slice comes out of what the dater hasn't spent
  s := least(s, app.left_for(p_d,p_d,'kiss'));
  update app.budgets set alloc=alloc-s where dater=p_d and who=p_d and kind='kiss' and period=app.period(p_d,'kiss');
  insert into app.budgets(dater,who,kind,period,alloc) values (p_d,p_u,'kiss',app.period(p_d,'kiss'),s) on conflict (dater,kind,period,who) do update set alloc=app.budgets.alloc+s;
  -- one Date a head, once a week: leaving and coming back doesn't mint another
  if not p_guest then insert into app.budgets(dater,who,kind,period,alloc) values (p_d,p_u,'date',app.period(p_d,'date'),1) on conflict do nothing; end if;
  perform app.say(p_d,null,'sys',app.name(p_u)||case when p_guest then ' is here on a guest pass' else ' joined the crew' end);
  perform app.push(p_d,app.name(p_u)||' said yes','They’re on your crew.','/crew');
end $$;

create function app.new_invite(p_guest boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); c text := ''; b bytea; a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  perform app.limit_rate(v,'invite',20,interval '1 day');
  if not (select dating from app.profiles where id=v) then perform app.oops('Start dating first, then pick a crew'); end if;
  if p_guest then
    if not app.premium(v) then perform app.oops('Guest passes come with premium'); end if;
    if exists (select 1 from app.invites where dater=v and guest and created_at >= date_trunc('month',now()) and (used_at is not null or expires_at>now())) then perform app.oops('You’ve used this month’s guest pass'); end if;
  elsif (select count(*) from app.swipers(v) where not guest)>=app.max_crew(v) then perform app.oops('Your crew is full'); end if;
  b := extensions.gen_random_bytes(8);
  for i in 0..7 loop c := c||substr(a,1+get_byte(b,i)%31,1); end loop;
  insert into app.invites(code,dater,guest,expires_at) values (c,v,p_guest,now()+case when p_guest then interval '1 day' else interval '14 days' end);
  return jsonb_build_object('code',c,'guest',p_guest);
end $$;
-- a wrong code returns null instead of failing, so that the count of tries is kept
create function app.read_invite(p_code text) returns app.invites language plpgsql security definer set search_path='' as $$
declare i app.invites;
begin
  perform app.limit_rate(auth.uid(),'code',20,interval '1 hour');
  select * into i from app.invites where code=upper(regexp_replace(p_code,'[^A-Za-z0-9]','','g')) and used_at is null and expires_at>now();
  if i.dater=auth.uid() then perform app.oops('That’s your own invite. Send it to a friend.'); end if;
  return i;
end $$;
create function app.peek_invite(p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare i app.invites;
begin
  if auth.uid() is null then perform app.oops('Sign in first'); end if;
  i := app.read_invite(p_code);
  if i.code is null or app.blocked(i.dater,auth.uid()) then return jsonb_build_object('ok',false,'msg','That invite isn’t good any more. Ask for a new one.'); end if;
  return jsonb_build_object('ok',true,'code',i.code,'id',i.dater,'name',app.name(i.dater),'photo',app.face(i.dater),'guest',i.guest);
end $$;
create function app.join_crew(p_code text, p_rel text default null, p_years text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); i app.invites;
begin
  if not exists (select 1 from app.profiles where id=v) then perform app.oops('Add your name and date of birth first'); end if;
  i := app.read_invite(p_code);
  if i.code is null or app.blocked(i.dater,v) then return jsonb_build_object('ok',false,'msg','That invite isn’t good any more. Ask for a new one.'); end if;
  if app.in_crew(i.dater,v) then perform app.oops('You’re already on this crew'); end if;
  perform app.lock_dater(i.dater);
  update app.invites set used_by=v, used_at=now() where code=i.code and used_at is null;
  if not found then return jsonb_build_object('ok',false,'msg','That invite isn’t good any more. Ask for a new one.'); end if;
  perform app.seat(i.dater,v,i.guest,p_rel,p_years);
  return jsonb_build_object('ok',true,'dater',i.dater);
end $$;
-- someone the dater is really connected to, already on Vouch
create function app.invite_friend(p_to uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  perform app.limit_rate(v,'invite',20,interval '1 day');
  if app.linked(v,p_to) is null or app.blocked(v,p_to) then perform app.oops('Send them an invite link instead'); end if;
  if app.in_crew(v,p_to) then perform app.oops('Already on your crew'); end if;
  insert into app.crew(dater,swiper,state) values (v,p_to,'invited') on conflict (dater,swiper) do update set state='invited', created_at=now() where app.crew.state<>'active';
  perform app.ping(p_to,'invite',v::text); perform app.push(p_to,app.name(v)||' picked you','They want you on their crew.','/friends');
  return jsonb_build_object('ok',true);
end $$;
create function app.answer_invite(p_dater uuid, p_yes boolean, p_rel text default null, p_years text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  if not exists (select 1 from app.crew where dater=p_dater and swiper=v and state='invited') then perform app.oops('That invite isn’t open any more'); end if;
  if p_yes then perform app.seat(p_dater,v,false,p_rel,p_years); else update app.crew set state='declined' where dater=p_dater and swiper=v; end if;
  perform app.ping(p_dater,'crew',p_dater::text);
  return jsonb_build_object('ok',true);
end $$;
create function app.set_member(p_swiper uuid, p_hold boolean default null, p_hours int default null, p_never boolean default false, p_mute boolean default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  update app.crew set hold=coalesce(p_hold,hold), mute=coalesce(p_mute,mute), hold_hours=case when p_never then null else coalesce(p_hours,hold_hours) end where dater=v and swiper=p_swiper and state='active';
  if not found then perform app.oops('They’re not on your crew'); end if;
  if p_never then update app.swipes set release_at=null where dater=v and by_id=p_swiper and state='held';
  elsif p_hours is not null then update app.swipes set release_at=created_at+make_interval(hours=>p_hours) where dater=v and by_id=p_swiper and state='held'; end if;
  perform app.ping(p_swiper,'crew',v::text); perform app.ping(v,'crew',v::text); return jsonb_build_object('ok',true);
exception when check_violation then perform app.oops('Pick 12, 24 or 72 hours'); return null;
end $$;
create function app.remove_member(p_swiper uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  if not exists (select 1 from app.crew where dater=v and swiper=p_swiper and state='active') then perform app.oops('They’re not on your crew'); end if;
  perform app.close_seat(v,p_swiper); update app.crew set state='removed' where dater=v and swiper=p_swiper;
  perform app.say(v,null,'sys',app.name(p_swiper)||' left the crew'); perform app.ping(p_swiper,'crew',v::text);
  return jsonb_build_object('ok',true);
end $$;
create function app.leave_crew(p_dater uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  if v=p_dater or not app.in_crew(p_dater,v) then perform app.oops('You’re not in this crew'); end if;
  perform app.close_seat(p_dater,v); update app.crew set state='left' where dater=p_dater and swiper=v;
  perform app.say(p_dater,null,'sys',app.name(v)||' left the crew'); perform app.ping(v,'crew','');
  return jsonb_build_object('ok',true);
end $$;
-- the dial: {"friend id": Kisses}. whatever is left over belongs to the dater. starts with the next day.
create function app.set_dial(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); t int;
begin
  perform app.lock_dater(v);
  if exists (select 1 from jsonb_each_text(p) where value !~ '^\d{1,2}$') then perform app.oops('That split doesn’t add up'); end if;
  update app.crew c set next_slice=(p->>(c.swiper::text))::int where dater=v and state='active' and p?(c.swiper::text);
  select sum(next_slice) into t from app.swipers(v);
  if t>25 then perform app.oops('That’s more than 25 Kisses'); end if;
  perform app.ping_crew(v); return jsonb_build_object('ok',true);
end $$;
create function app.hand_date(p_from uuid, p_to uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); w date;
begin
  perform app.roll(v); w := app.period(v,'date');
  if p_from=p_to or not app.in_crew(v,p_from) or not app.in_crew(v,p_to) then perform app.oops('Pick someone on your crew'); end if;
  update app.budgets set alloc=alloc-1 where dater=v and who=p_from and kind='date' and period=w and alloc>spent;
  if not found then perform app.oops('That Date is already spent'); end if;
  insert into app.budgets(dater,who,kind,period,alloc) values (v,p_to,'date',w,1) on conflict (dater,kind,period,who) do update set alloc=app.budgets.alloc+1;
  perform app.ping_crew(v); return jsonb_build_object('ok',true);
end $$;

/* ---------- swiping ---------- */
create function app.swipe(p_dater uuid, p_target uuid, p_act text, p_piece uuid default null, p_opener text default null, p_shown boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin perform app.limit_rate(v,'swipe',400,interval '1 hour'); return app.record_swipe(p_dater,v,p_target,p_act,p_piece,p_opener,p_shown); end $$;
create function app.undo_swipe(p_dater uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); s app.swipes;
begin
  perform app.need_crew(p_dater,v); perform app.lock_dater(p_dater);
  select * into s from app.swipes where dater=p_dater and by_id=v and created_at>now()-interval '1 day' and state in ('out','held') order by created_at desc limit 1;
  if s.id is null then perform app.oops('Nothing to undo yet'); end if;
  if exists (select 1 from app.matches where a=least(p_dater,s.target) and b=greatest(p_dater,s.target)) then
    -- a friend only hears about a match through their own results, so don't confirm it here when that's muted
    perform app.oops('Too late to take that one back'); end if;
  delete from app.swipes where id=s.id;
  if s.payer is not null then update app.budgets set spent=greatest(0,spent-1) where dater=p_dater and who=s.payer and kind=s.act and period=s.period; end if;
  if s.feed_id is not null then update app.feed set gone=true where id=s.feed_id; end if;
  perform app.ping_crew(p_dater);
  return jsonb_build_object('ok',true,'id',s.target,'name',app.name(s.target));
end $$;
create function app.held_answer(p_id uuid, p_yes boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); s app.swipes;
begin
  select * into s from app.swipes where id=p_id and dater=v and state='held';
  if s.id is null then perform app.oops('That one already went out'); end if;
  if p_yes then perform app.release(p_id); else update app.swipes set state='dumped' where id=p_id; end if;
  perform app.ping(s.by_id,'results',v::text); perform app.ping(v,'held','');
  return jsonb_build_object('ok',true);
end $$;
-- "not my type" on a friend's swipe: say so in the chat, and take the Kiss back if it hasn't landed
create function app.react(p_feed bigint, p_more boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); f app.feed; back boolean := false;
begin
  select * into f from app.feed where id=p_feed and kind='ev' and not gone;
  if f.id is null or f.dater<>v then perform app.oops('That swipe was taken back'); end if;
  perform app.lock_dater(v);
  perform app.say(v,v,'msg',case when p_more then 'More like '||app.name(f.target)||', please' else app.name(f.target)||'? Not my type at all' end);
  if not p_more and not exists (select 1 from app.matches where a=least(v,f.target) and b=greatest(v,f.target)) then
    insert into app.swipes(dater,target,by_id,act) values (v,f.target,v,'pass') on conflict (dater,target,by_id) do update set act='pass', state='out';
    perform app.pull_back(v,f.target); back := true; perform app.ping(f.who,'results',v::text);
  end if;
  return jsonb_build_object('ok',true,'back',back);
end $$;

/* ---------- crew chat ---------- */
create function app.post(p_dater uuid, p_body text, p_sticker boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); m app.crew;
begin
  perform app.need_crew(p_dater,v); perform app.limit_rate(v,'post',40,interval '1 minute');
  if coalesce(trim(p_body),'')='' then perform app.oops('Write something first'); end if;
  if char_length(p_body)>600 or (p_sticker and char_length(p_body)>20) then perform app.oops('That’s too long'); end if;
  perform app.say(p_dater,v,case when p_sticker then 'stk' else 'msg' end,trim(p_body));
  perform app.push(u, app.name(p_dater)||'’s crew', app.name(v)||': '||left(trim(p_body),120), case when u=p_dater then '/crew' else '/crew/'||p_dater end,'chat')
    from (select p_dater u union select swiper from app.swipers(p_dater)) x where u<>v;
  return jsonb_build_object('ok',true);
end $$;
create function app.read_chat(p_dater uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); f bigint;
begin
  perform app.need_crew(p_dater,v); select coalesce(max(id),0) into f from app.feed where dater=p_dater;
  if v=p_dater then update app.profiles set feed_read=f where id=v; else update app.crew set feed_read=f where dater=p_dater and swiper=v; end if;
  return jsonb_build_object('ok',true);
end $$;
create function app.share_card(p_dater uuid, p_target uuid, p_body text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  perform app.need_crew(p_dater,v); perform app.limit_rate(v,'card',30,interval '1 hour');
  if not app.seen(p_target) or app.blocked(p_dater,p_target) or p_target=p_dater then perform app.oops('They’re not available any more'); end if;
  perform app.say(p_dater,v,'card',coalesce(nullif(trim(left(p_body,300)),''),'What do we think?'),p_target); return jsonb_build_object('ok',true);
end $$;
create function app.start_call(p_dater uuid, p_target uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); f bigint;
begin
  perform app.need_crew(p_dater,v); perform app.lock_dater(p_dater);
  if (select count(*) from app.swipers(p_dater))<1 then perform app.oops('A crew’s call needs a friend'); end if;
  if not app.seen(p_target) or app.blocked(p_dater,p_target) or p_target in (p_dater,v) then perform app.oops('They’re not available any more'); end if;
  if exists (select 1 from app.feed where dater=p_dater and target=p_target and kind='call' and state='open') then perform app.oops('There’s already a call on them'); end if;
  if exists (select 1 from app.matches where a=least(p_dater,p_target) and b=greatest(p_dater,p_target)) or app.like_from(p_dater,p_target) is not null
     or exists (select 1 from app.swipes where dater=p_dater and target=p_target and by_id=p_dater and act='pass' and v<>p_dater) then perform app.oops('That one’s already decided'); end if;
  f := app.say(p_dater,v,'call',null,p_target,null,'{}','open');
  perform app.push(u, app.name(p_dater)||'’s crew', app.name(v)||' made a crew’s call. Kiss or pass?', case when u=p_dater then '/crew' else '/crew/'||p_dater end,'chat')
    from (select p_dater u union select swiper from app.swipers(p_dater)) x where u<>v;
  if v<>p_dater then return app.vote_call(f,true); end if;
  return jsonb_build_object('ok',true,'id',f);
end $$;
create function app.vote_call(p_feed bigint, p_yes boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); f app.feed; need int; y int; n int; k int;
begin
  select * into f from app.feed where id=p_feed and kind='call';
  if f.id is null then perform app.oops('That call is over'); end if;
  perform app.need_crew(f.dater,v); perform app.lock_dater(f.dater);
  select * into f from app.feed where id=p_feed;
  if f.state<>'open' then perform app.oops('That call is over'); end if;
  if v=f.dater then
    if p_yes then return app.record_swipe(v,v,f.target,'kiss',null,null,true); end if;
    insert into app.swipes(dater,target,by_id,act,shown) values (v,f.target,v,'pass',true) on conflict (dater,target,by_id) do update set act='pass', state='out';
    perform app.pull_back(v,f.target); perform app.ping_crew(v); return jsonb_build_object('ok',true);
  end if;
  insert into app.call_votes(feed_id,who,yes) values (p_feed,v,p_yes) on conflict do nothing;
  select count(*) into k from app.swipers(f.dater); need := least(2,k);
  select count(*) filter (where yes), count(*) filter (where not yes) into y,n from app.call_votes where feed_id=p_feed;
  if y>=need then perform app.settle(p_feed); elsif k-n<need then update app.feed set state='off' where id=p_feed; end if;
  perform app.ping_crew(f.dater); return jsonb_build_object('ok',true);
end $$;
create function app.ask_kisses(p_dater uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  perform app.need_crew(p_dater,v); if v=p_dater then perform app.oops('They’re all yours already'); end if;
  if exists (select 1 from app.feed where dater=p_dater and who=v and kind='askk' and state='open') then perform app.oops('You already asked. '||app.name(p_dater)||' will see it.'); end if;
  perform app.limit_rate(v,'askk'||p_dater,3,interval '1 day');
  perform app.say(p_dater,v,'askk',null,null,null,'{}','open'); perform app.push(p_dater,'Your crew',app.name(v)||' wants two more Kisses','/crew');
  return jsonb_build_object('ok',true);
end $$;
create function app.give_kisses(p_feed bigint, p_yes boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); f app.feed; w uuid; n int := 0; d date;
begin
  perform app.roll(v); d := app.period(v,'kiss');
  select * into f from app.feed where id=p_feed and dater=v and kind='askk' and state='open';
  if f.id is null then perform app.oops('You already answered that'); end if;
  if p_yes then
    if not app.in_crew(v,f.who) then perform app.oops('They’re not on your crew any more'); end if;
    for i in 1..2 loop
      select who into w from app.budgets where dater=v and kind='kiss' and period=d and who<>f.who and alloc>spent order by (who=v) desc, alloc-spent desc limit 1;
      exit when w is null;
      update app.budgets set alloc=alloc-1 where dater=v and kind='kiss' and period=d and who=w; n := n+1; w := null;
    end loop;
    if n=0 then perform app.oops('Nobody has any left today'); end if;
    insert into app.budgets(dater,who,kind,period,alloc) values (v,f.who,'kiss',d,n) on conflict (dater,kind,period,who) do update set alloc=app.budgets.alloc+n;
  end if;
  update app.feed set state=case when p_yes then 'yes' else 'no' end, data=jsonb_build_object('n',n) where id=p_feed;
  if p_yes then perform app.push(f.who,app.name(v)||'’s crew','You got '||n||' more','/crew/'||v); end if;
  perform app.ping_crew(v); return jsonb_build_object('ok',true,'n',n);
end $$;
-- edits: new words for a prompt, another photo from the pool, or a brand new prompt
create function app.suggest_edit(p_dater uuid, p_piece uuid default null, p_text text default null, p_photo uuid default null, p_question text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); q app.pieces; o app.pieces;
begin
  perform app.need_crew(p_dater,v); perform app.limit_rate(v,'edit',30,interval '1 day'); if v=p_dater then perform app.oops('It’s your profile. Just edit it.'); end if;
  if p_piece is not null then select * into q from app.pieces where id=p_piece and owner=p_dater and gone_at is null; if q.id is null then perform app.oops('That piece is gone'); end if; end if;
  if p_photo is not null then
    select * into o from app.pieces where id=p_photo and owner=p_dater and gone_at is null and kind='photo';
    if o.id is null or q.kind is distinct from 'photo' or o.id=q.id then perform app.oops('Pick another photo from the pool'); end if;
    perform app.say(p_dater,v,'edit',null,null,p_piece,jsonb_build_object('photo',p_photo),'open');
  else
    if coalesce(trim(p_text),'')='' or char_length(p_text)>160 or (q.id is not null and trim(p_text)=q.answer) then perform app.oops('Change the words first'); end if;
    if q.id is null and coalesce(trim(p_question),'')='' then perform app.oops('Give the prompt a title'); end if;
    perform app.say(p_dater,v,'edit',trim(p_text),null,p_piece,case when q.id is null then jsonb_build_object('q',left(trim(p_question),60)) else '{}'::jsonb end,'open');
  end if;
  perform app.push(p_dater,'Your crew',app.name(v)||' suggested an edit','/crew');
  return jsonb_build_object('ok',true);
end $$;
create function app.answer_edit(p_feed bigint, p_yes boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); f app.feed; a int; b int; o uuid; n int;
begin
  select * into f from app.feed where id=p_feed and dater=v and kind='edit' and state='open' for update;
  if f.id is null then perform app.oops('You already answered that'); end if;
  if p_yes then
    if f.data?'q' then
      if (select count(*) from app.pieces where owner=v and gone_at is null)>=10 then perform app.oops('You have ten pieces. Delete one first.'); end if;
      select coalesce(max(pos),0)+1 into n from app.pieces where owner=v and gone_at is null;
      insert into app.pieces(owner,kind,question,answer,pos) values (v,'prompt',f.data->>'q',f.body,n);
    elsif f.data?'photo' then
      o := (f.data->>'photo')::uuid; select pos into a from app.pieces where id=f.piece; select pos into b from app.pieces where id=o and gone_at is null;
      if not found then perform app.oops('That photo is gone'); end if;
      update app.pieces set pos=b where id=f.piece; update app.pieces set pos=a where id=o;
    else update app.pieces set answer=f.body, pos=coalesce(pos,(select coalesce(max(pos),0)+1 from app.pieces where owner=v and gone_at is null)) where id=f.piece and gone_at is null; end if;
    perform app.check_live(v);
  end if;
  update app.feed set state=case when p_yes then 'yes' else 'no' end where id=p_feed; perform app.ping_crew(v);
  return jsonb_build_object('ok',true);
end $$;

/* ---------- picks and conversations: only ever the two people in them ---------- */
create function app.my_side(p_match uuid, p_u uuid) returns app.sides language plpgsql stable security definer set search_path='' as $$
declare s app.sides;
begin
  select s1.* into s from app.sides s1 join app.matches m on m.id=s1.match_id where s1.match_id=p_match and s1.who=p_u and m.ended_at is null;
  if s.match_id is null then perform app.oops('This match is gone'); end if; return s;
end $$;
create function app.set_pick(p_match uuid, p_state text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); s app.sides := app.my_side(p_match,v);
begin
  if s.state='open' then perform app.oops('You two are already talking'); end if;
  if p_state not in ('new','hold','dumped') then perform app.oops('Unknown choice'); end if;
  update app.sides set state=p_state where match_id=p_match and who=v; perform app.ping(v,'match',p_match::text); return jsonb_build_object('ok',true);
end $$;
create function app.send(p_match uuid, p_body text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); s app.sides := app.my_side(p_match,v); i bigint; o app.sides;
begin
  perform app.limit_rate(v,'text',60,interval '1 minute');
  if coalesce(trim(p_body),'')='' then perform app.oops('Write something first'); end if;
  if char_length(p_body)>1000 then perform app.oops('That’s too long'); end if;
  insert into app.messages(match_id,who,body) values (p_match,v,trim(p_body)) returning id into i;
  update app.sides set state='open', read_id=i where match_id=p_match and who=v;
  update app.sides set state='open' where match_id=p_match and who=s.other and state in ('new','hold');
  select * into o from app.sides where match_id=p_match and who=s.other;
  if o.state='open' then perform app.ping(s.other,'text',p_match::text); perform app.push(s.other,app.name(v),'Sent you a message','/match/'||p_match,'texts'); end if;
  perform app.ping(v,'text',p_match::text);
  return jsonb_build_object('ok',true,'id',i);
end $$;
create function app.read_match(p_match uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin update app.sides set read_id=coalesce((select max(id) from app.messages where match_id=p_match),0) where match_id=p_match and who=v; return jsonb_build_object('ok',true); end $$;
create function app.end_match(p_match uuid) returns void language plpgsql security definer set search_path='' as $$
declare m app.matches; pl app.plans; w uuid;
begin
  update app.matches set ended_at=now() where id=p_match and ended_at is null returning * into m; if m.id is null then return; end if;
  update app.rings set state='over' where match_id=p_match and state in ('asked','later','yes');
  for pl in delete from app.plans where match_id=p_match returning * loop update app.feed set gone=true where dater=pl.dater and kind='plan' and data->>'plan'=pl.id::text; end loop;
  perform app.ping(m.a,'match',''); perform app.ping(m.b,'match','');
end $$;
create function app.unmatch(p_match uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare s app.sides := app.my_side(p_match,app.me()); begin perform app.end_match(p_match); return jsonb_build_object('ok',true); end $$;
create function app.block_person(p_other uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); m uuid;
begin
  if v=p_other then perform app.oops('That’s you'); end if;
  insert into app.blocks(who,other) values (v,p_other) on conflict do nothing;
  select id into m from app.matches where a=least(v,p_other) and b=greatest(v,p_other); if m is not null then perform app.end_match(m); end if;
  -- a block also ends any crew the two share directly
  if app.in_crew(v,p_other) then perform app.remove_member(p_other); end if;
  if app.in_crew(p_other,v) then perform app.leave_crew(p_other); end if;
  return jsonb_build_object('ok',true);
end $$;
create function app.unblock(p_other uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin delete from app.blocks where who=app.me() and other=p_other; return jsonb_build_object('ok',true); end $$;
-- a report blocks too. p_dater says whose deck it came from when a friend reports.
create function app.report(p_other uuid, p_reason text, p_note text default null, p_dater uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); n int;
begin
  perform app.limit_rate(v,'report',20,interval '1 day');
  if not exists (select 1 from app.profiles where id=p_other) or v=p_other then perform app.oops('They’re not on Vouch any more'); end if;
  insert into app.reports(who,about,reason,note,for_dater) values (v,p_other,left(p_reason,60),left(p_note,500),p_dater);
  perform app.block_person(p_other);
  -- three different people, or two for age: hidden until someone has looked
  select count(distinct who) into n from app.reports where about=p_other and handled_at is null;
  if n>=3 or (select count(distinct who) from app.reports where about=p_other and handled_at is null and reason='Under 18')>=2 then update app.profiles set hidden_at=coalesce(hidden_at,now()) where id=p_other; end if;
  return jsonb_build_object('ok',true);
end $$;
create function app.share_win(p_match uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); s app.sides := app.my_side(p_match,v);
begin
  if s.shared then perform app.oops('Your crew already knows'); end if;
  if not exists (select 1 from app.swipers(v)) then perform app.oops('Invite a crew first'); end if;
  update app.sides set shared=true where match_id=p_match and who=v;
  perform app.say(v,v,'win',null,s.other,null,jsonb_build_object('by',coalesce(s.by_id,v)));
  perform app.push(c.swiper,app.name(v)||'’s crew',case when c.swiper=s.by_id then 'Your pick actually worked' else 'It’s a match' end,'/crew/'||v) from app.swipers(v) c;
  return jsonb_build_object('ok',true);
end $$;

/* ---------- the date plan ---------- */
create function app.set_plan(p_match uuid, p_at timestamptz, p_check timestamptz, p_place text, p_told uuid[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); s app.sides := app.my_side(p_match,v); i uuid;
begin
  if s.state<>'open' then perform app.oops('Start talking first'); end if;
  if coalesce(trim(p_place),'')='' then perform app.oops('Add where you’re meeting'); end if;
  if coalesce(cardinality(p_told),0)=0 or exists (select 1 from unnest(p_told) u where u=v or not app.in_crew(v,u)) then perform app.oops('Pick at least one friend'); end if;
  if p_at < now()-interval '6 hours' or p_check<=p_at or p_check<=now() then perform app.oops('Pick a time that’s still ahead'); end if;
  insert into app.plans(match_id,dater,starts_at,check_at,place,told) values (p_match,v,p_at,p_check,trim(left(p_place,120)),p_told)
    on conflict (match_id,dater) do update set starts_at=excluded.starts_at, check_at=excluded.check_at, place=excluded.place, told=excluded.told, state='set' returning id into i;
  update app.feed set gone=true where dater=v and kind='plan' and data->>'plan'=i::text;
  perform app.say(v,v,'plan',null,s.other,null,jsonb_build_object('plan',i,'to',to_jsonb(p_told)));
  perform app.push(u,app.name(v)||'’s crew','They shared a date plan with you','/crew/'||v) from unnest(p_told) u;
  return jsonb_build_object('ok',true);
end $$;
create function app.home_safe(p_match uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); p app.plans;
begin
  update app.plans set state='home' where match_id=p_match and dater=v returning * into p; if p.id is null then perform app.oops('No plan for this one'); end if;
  perform app.push(u,app.name(v)||' is home safe','','/crew/'||v) from unnest(p.told) u; perform app.ping_crew(v); return jsonb_build_object('ok',true);
end $$;
create function app.drop_plan(p_match uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); p app.plans;
begin
  delete from app.plans where match_id=p_match and dater=v returning * into p; update app.feed set gone=true where dater=v and kind='plan' and data->>'plan'=p.id::text;
  perform app.ping_crew(v); return jsonb_build_object('ok',true);
end $$;
create function app.nudge(p_dater uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  perform app.need_crew(p_dater,v); perform app.limit_rate(v,'nudge',5,interval '1 hour');
  if not exists (select 1 from app.plans where dater=p_dater and v=any(told) and state='late') then perform app.oops('Nothing to check on right now'); end if;
  perform app.push(p_dater,app.name(v)||': Home yet?','Tap to tell your crew you’re home safe.','/crew'); perform app.ping(p_dater,'nudge',app.name(v)); return jsonb_build_object('ok',true);
end $$;

/* ---------- Ring: the 90-second call ---------- */
create function app.rings_left(p_u uuid) returns int language sql stable security definer set search_path='' as $$
  select greatest(0,(case when app.premium(p_u) then 3 else 1 end)-(select count(*) from app.rings where from_id=p_u and yes_at >= date_trunc('month',now())))::int $$;
create function app.ring_ask(p_match uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); s app.sides := app.my_side(p_match,v);
begin
  if s.state<>'open' then perform app.oops('Say something first'); end if;
  if app.rings_left(v)<1 then perform app.oops('No Rings left this month'); end if;
  perform app.lock_pair(v,s.other);
  if exists (select 1 from app.rings where match_id=p_match and state in ('asked','later','yes') and expires_at>now()) then perform app.oops('There’s already an ask waiting'); end if;
  if exists (select 1 from app.rings where match_id=p_match and from_id=v and state='no') then perform app.oops('Not right now. They can ring you.'); end if;
  insert into app.rings(match_id,from_id,to_id) values (p_match,v,s.other);
  if (select state from app.sides where match_id=p_match and who=s.other)='open' then perform app.push(s.other,app.name(v),'Wants to ring you. 90 seconds, voice only.','/match/'||p_match,'rings'); end if;
  perform app.ping(s.other,'ring',p_match::text); perform app.ping(v,'ring',p_match::text); return jsonb_build_object('ok',true);
end $$;
create function app.ring_answer(p_ring uuid, p_answer text, p_at timestamptz default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); r app.rings;
begin
  select * into r from app.rings where id=p_ring and state in ('asked','later') and expires_at>now() and v=case when state='later' then from_id else to_id end for update;
  if r.id is null then perform app.oops('That ask has ended'); end if;
  if p_answer='yes' then
    if app.rings_left(r.from_id)<1 then update app.rings set state='over' where id=p_ring; perform app.oops('That ask has ended'); end if;
    update app.rings set state='yes', yes_at=now(), expires_at=greatest(now(),coalesce(later_at,now()))+interval '24 hours' where id=p_ring;
  elsif p_answer='later' and p_at between now() and now()+interval '14 days' then update app.rings set state='later', later_at=p_at, expires_at=now()+interval '48 hours' where id=p_ring;
  elsif p_answer='no' then update app.rings set state='no' where id=p_ring;
  else perform app.oops('Pick a time in the next two weeks'); end if;
  if p_answer<>'no' then perform app.push(case when v=r.from_id then r.to_id else r.from_id end, app.name(v), case p_answer when 'yes' then 'Said yes. Ring when you’re ready.' else 'Suggested another time to ring' end,'/match/'||r.match_id,'rings'); end if;
  perform app.ping(r.from_id,'ring',r.match_id::text); perform app.ping(r.to_id,'ring',r.match_id::text); return jsonb_build_object('ok',true);
end $$;
-- both phones say they're here; the 90 seconds start when the second one arrives
create function app.ring_here(p_ring uuid, p_do text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); r app.rings; o uuid;
begin
  select * into r from app.rings where id=p_ring and v in (from_id,to_id) for update; if r.id is null then perform app.oops('That call is over'); end if;
  o := case when v=r.from_id then r.to_id else r.from_id end;
  if p_do='end' then
    if r.state='yes' then
      update app.rings set state='done', here='{}' where id=p_ring returning * into r;
      if r.started_at is not null then insert into app.messages(match_id,who,body) values (r.match_id,null,'You talked. Nobody’s number was shared.'); end if;
    end if;
  elsif p_do='leave' then update app.rings set here=array_remove(here,v) where id=p_ring returning * into r; -- always fine, even once it's over
  elsif r.state<>'yes' or r.expires_at<=now() then perform app.oops('That call is over');
  elsif p_do='join' then
    update app.rings set here=array(select distinct u from unnest(here||v) u) where id=p_ring returning * into r;
    if cardinality(r.here)=2 and r.started_at is null then update app.rings set started_at=now() where id=p_ring returning * into r;
    elsif cardinality(r.here)=1 then perform app.push(o,app.name(v)||' is ringing you','90 seconds, voice only','/call/'||p_ring,'rings'); end if;
  elsif p_do='keep' then update app.rings set keep=array(select distinct u from unnest(keep||v) u) where id=p_ring returning * into r;
  end if;
  perform app.ping(o,'call',p_ring::text); perform app.ping(v,'call',p_ring::text);
  return app.ring_json(r,v);
end $$;
create function app.ring_json(r app.rings, p_u uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',r.id,'match',r.match_id,'state',case when r.expires_at<=now() and r.state in ('asked','later','yes') then 'over' else r.state end,'mine',r.from_id=p_u,'later_at',r.later_at,'expires_at',r.expires_at,
    'started_at',r.started_at,'secs',case when r.started_at is null then 90 else greatest(0,90-extract(epoch from now()-r.started_at))::int end,
    'here',cardinality(r.here),'i_keep',p_u=any(r.keep),'both_keep',cardinality(r.keep)=2,'other',case when r.from_id=p_u then r.to_id else r.from_id end) $$;
create function app.ring_state(p_ring uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid := app.me(); r app.rings;
begin select * into r from app.rings where id=p_ring and v in (from_id,to_id); if r.id is null then perform app.oops('That call is over'); end if; return app.ring_json(r,v)||jsonb_build_object('name',app.name(case when v=r.from_id then r.to_id else r.from_id end),'photo',app.face(case when v=r.from_id then r.to_id else r.from_id end)); end $$;

/* ---------- who you really know, and vouching ---------- */
create function app.sync_contacts(p_phones text[], p_emails text[] default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); n int;
begin
  perform app.limit_rate(v,'contacts',10,interval '1 day');
  if coalesce(cardinality(p_phones),0)+coalesce(cardinality(p_emails),0)>10000 then perform app.oops('That’s a lot of contacts. Try fewer.'); end if;
  delete from app.contact_hashes where owner=v and src='contacts';
  insert into app.contact_hashes(owner,src,h) select distinct v,'contacts',app.hash(x) from (
    select regexp_replace(u,'\D','','g') x from unnest(p_phones) u union select lower(trim(u)) from unnest(p_emails) u) y where length(x)>=7 on conflict do nothing;
  n := app.relink(v,'contacts'); return jsonb_build_object('ok',true,'links',n);
end $$;
-- from the person's own Instagram export: their handle, and the handles that follow both ways
create function app.sync_instagram(p_handle text, p_mutuals text[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); n int; h text := lower(regexp_replace(trim(p_handle),'^@',''));
begin
  perform app.limit_rate(v,'contacts',10,interval '1 day');
  if h !~ '^[a-z0-9._]{1,30}$' then perform app.oops('That isn’t an Instagram name'); end if;
  if coalesce(cardinality(p_mutuals),0) not between 1 and 10000 then perform app.oops('No one in that file follows you back'); end if;
  begin update app.profiles set ig_h=app.hash('ig:'||h) where id=v; exception when unique_violation then perform app.oops('Someone else already linked that account. Report it if it’s yours.'); end;
  delete from app.contact_hashes where owner=v and src='ig';
  insert into app.contact_hashes(owner,src,h) select distinct v,'ig',app.hash('ig:'||lower(regexp_replace(trim(u),'^@',''))) from unnest(p_mutuals) u where trim(u)<>'' on conflict do nothing;
  n := app.relink(v,'ig'); return jsonb_build_object('ok',true,'links',n);
end $$;
create function app.disconnect(p_src text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  delete from app.contact_hashes where owner=v and src=p_src; delete from app.links where src=p_src and v in (a,b);
  if p_src='ig' then update app.profiles set ig_h=null where id=v; end if;
  return jsonb_build_object('ok',true);
end $$;
create function app.vouch_for(p_subject uuid, p_rel text, p_line text, p_years text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); d record;
begin
  perform app.limit_rate(v,'vouch',20,interval '1 day');
  if app.linked(v,p_subject) is null or app.blocked(v,p_subject) then perform app.oops('You can only vouch for people you really know'); end if;
  if coalesce(trim(p_rel),'')='' then perform app.oops('Say how you know them'); end if;
  if coalesce(trim(p_line),'')='' then perform app.oops('Write one line first'); end if;
  insert into app.vouches(subject,by_id,rel,years,line) values (p_subject,v,p_rel,nullif(p_years,''),left(trim(p_line),110))
    on conflict (subject,by_id) do update set rel=excluded.rel, years=excluded.years, line=excluded.line, state='waiting', created_at=now();
  update app.vouch_asks set state='done' where by_id=v and subject=p_subject;
  perform app.ping(p_subject,'vouch',''); perform app.push(p_subject,app.name(v)||' vouched for you','Have a look before it shows.','/vouches');
  return jsonb_build_object('ok',true);
end $$;
create function app.answer_vouch(p_id uuid, p_yes boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); o app.vouches; c record;
begin
  update app.vouches set state=case when p_yes then 'ok' else 'no' end where id=p_id and subject=v returning * into o;
  if o.id is null then perform app.oops('That vouch is gone'); end if;
  if p_yes then
    if app.in_crew(v,o.by_id) then perform app.say(v,o.by_id,'vch',o.line,v,null,jsonb_build_object('rel',o.rel,'years',o.years)); end if;
    -- a friend who was asked about them hears back through the crew that asked
    for c in select dater from app.vouch_asks a where by_id=o.by_id and subject=v and state='done' and app.in_crew(a.dater,o.by_id) loop
      perform app.say(c.dater,o.by_id,'vch',o.line,v,null,jsonb_build_object('rel',o.rel,'years',o.years)); end loop;
    delete from app.vouch_asks where by_id=o.by_id and subject=v and state='done';
  end if;
  return jsonb_build_object('ok',true);
end $$;
create function app.ask_vouch(p_by uuid, p_subject uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  perform app.limit_rate(v,'askv',20,interval '1 day');
  if p_subject=v then if not app.in_crew(v,p_by) then perform app.oops('Ask someone on your crew'); end if;
  elsif not app.in_crew(v,p_by) or app.linked(p_by,p_subject) is null then perform app.oops('They don’t know each other well enough'); end if;
  insert into app.vouch_asks(dater,by_id,subject) values (v,p_by,p_subject) on conflict (dater,by_id,subject) do update set state='open', created_at=now();
  perform app.ping(p_by,'askv',''); perform app.push(p_by,app.name(v)||'’s crew',case when p_subject=v then 'Would you vouch for '||app.name(v)||'?' else 'Would you vouch for '||app.name(p_subject)||'?' end,'/friends');
  return jsonb_build_object('ok',true);
end $$;
create function app.skip_vouch(p_dater uuid, p_subject uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin update app.vouch_asks set state='no' where by_id=app.me() and dater=p_dater and subject=p_subject; return jsonb_build_object('ok',true); end $$;
