-- Two things the stores look for before a first release.
-- 1. Ring stays out of sight until calls are switched on. One number does it, and the app follows by itself:
--      update app.settings set value = 1 where name = 'calls';
-- 2. What a friend writes can be reported by the dater and by anyone on the crew: a line on an Item? vote,
--    a chat message, the words with a shared profile, a suggested edit and a good word.

insert into app.settings values ('calls', 0, '1 once the private line for calls has its keys. at 0 the app shows nothing about Ring');
create or replace function app.ring_ask(p_match uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); s app.sides := app.my_side(p_match,v);
begin
  if app.setting('calls')=0 then perform app.oops('Calls aren’t switched on yet'); end if;
  if s.state<>'open' then perform app.oops('Say something first'); end if;
  if app.rings_left(v)<1 then perform app.oops('No Rings left this month'); end if;
  perform app.lock_pair(v,s.other);
  if exists (select 1 from app.rings where match_id=p_match and state in ('asked','later','yes') and expires_at>now()) then perform app.oops('There’s already an ask waiting'); end if;
  if exists (select 1 from app.rings where match_id=p_match and from_id=v and state='no') then perform app.oops('Not right now. They can ring you.'); end if;
  insert into app.rings(match_id,from_id,to_id) values (p_match,v,s.other);
  if (select state from app.sides where match_id=p_match and who=s.other)='open' then perform app.push(s.other,app.name(v),'Wants to ring you. 90 seconds, voice only.','/match/'||p_match,'rings'); end if;
  perform app.ping(s.other,'ring',p_match::text); perform app.ping(v,'ring',p_match::text); return jsonb_build_object('ok',true);
end $$;

create or replace function app.home() returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := auth.uid(); p app.profiles; r jsonb;
begin
  if v is null then perform app.oops('Sign in first'); end if;
  select * into p from app.profiles where id=v;
  if p.id is null then return jsonb_build_object('me',null); end if;
  if p.banned_at is not null then return jsonb_build_object('me',null,'closed',true); end if;
  update app.profiles set seen_at=now() where id=v and seen_at<now()-interval '10 minutes';
  select jsonb_build_object('calls',app.setting('calls')>0,'me',jsonb_build_object('id',v,'name',p.first_name,'age',app.age(p.birthdate),'gender',p.gender,'show_me',p.show_me,'goal',p.goal,'job',p.job,'smoking',p.smoking,'drinking',p.drinking,'drugs',p.drugs,
      'lo',p.lo,'hi',p.hi,'miles',p.miles,'circle',p.circle,'dating',p.dating,'live',p.live_at is not null,'paused',p.paused,'hide_known',p.hide_known,'quiet',to_jsonb(p.quiet),'hidden',p.hidden_at is not null,'placed',p.lat is not null,'photo',app.face(v),'premium',app.premium(v),
      'chosen',p.chosen_by,'chosen_name',app.name(p.chosen_by),'ig',p.ig_h is not null,'contacts',exists(select 1 from app.contact_hashes where owner=v and src='contacts'),
      'pieces',coalesce((select jsonb_agg(app.piece_json(q) order by q.created_at) from app.pieces q where owner=v and gone_at is null),'[]'::jsonb)),
    'crews',coalesce((select jsonb_agg(jsonb_build_object('dater',c.dater,'name',app.name(c.dater),'photo',app.face(c.dater),'live',(select live_at is not null from app.profiles where id=c.dater),'pitched',exists(select 1 from app.pitches where dater=c.dater and swiper=v),
        'guest',c.guest,'ends_at',c.ends_at,'kiss',case when exists(select 1 from app.budgets where dater=c.dater and who=v and kind='kiss' and period=app.period(c.dater,'kiss')) then app.left_for(c.dater,v,'kiss') else c.next_slice end,
        'all',coalesce((select alloc from app.budgets where dater=c.dater and who=v and kind='kiss' and period=app.period(c.dater,'kiss')),c.next_slice),'date',app.left_for(c.dater,v,'date'),
        'unread',app.unread(c.dater,v),'held',(select count(*) from app.swipes where dater=c.dater and by_id=v and state='held'),'edits',(select count(*) from app.feed where dater=c.dater and who=v and kind='edit' and state='open')) order by c.joined_at)
      from app.crew c where c.swiper=v and c.state='active' and (c.ends_at is null or c.ends_at>now())),'[]'::jsonb),
    'invites',coalesce((select jsonb_agg(jsonb_build_object('dater',dater,'name',app.name(dater),'photo',app.face(dater))) from app.crew where swiper=v and state='invited' and not app.blocked(dater,v)),'[]'::jsonb),
    'asks',coalesce((select jsonb_agg(jsonb_build_object('dater',a.dater,'dater_name',app.name(a.dater),'subject',a.subject,'name',app.name(a.subject),'photo',app.face(a.subject))) from app.vouch_asks a where by_id=v and state='open' and app.in_crew(a.dater,v)),'[]'::jsonb),
    'removed',coalesce((select jsonb_agg(app.name(dater)) from app.crew where swiper=v and state='removed'),'[]'::jsonb),
    'vouches_waiting',(select count(*) from app.vouches where subject=v and state='waiting'),
    'crew_size',(select count(*) from app.swipers(v)),
    'crew_unread',app.unread(v,v),
    'new_picks',(select count(*) from app.sides s join app.matches m on m.id=s.match_id where s.who=v and s.state='new' and m.ended_at is null and app.seen(s.other)),
    'new_texts',(select count(*) from app.sides s join app.matches m on m.id=s.match_id where s.who=v and s.state='open' and m.ended_at is null and exists(select 1 from app.messages x where x.match_id=s.match_id and x.id>s.read_id and x.who is distinct from v)))
  into r;
  return r;
end $$;

/* ---------- reporting what someone wrote ---------- */
-- the words are kept as they were, because a line can be changed after someone reports it
alter table app.reports add column feed_id bigint references app.feed(id) on delete set null, add column line text;
create index on app.reports (feed_id);
-- whoever reported a line stops seeing it. everyone else still does until someone has looked.
create or replace function app.vote_json(f app.feed, p_u uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select case when f.id is null or p_u=f.target or not app.in_crew(f.dater,p_u) then null else jsonb_build_object('id',f.id,'by',f.who,
    'live',f.state in ('open','called') and not f.gone,'called',f.state='called','need',app.vote_need(f.dater),
    'mine',(select yes from app.call_votes where feed_id=f.id and who=p_u),
    'votes',coalesce((select jsonb_agg(jsonb_build_object('who',v.who,'name',app.name(v.who),'photo',app.face(v.who),'yes',v.yes,'line',case when not exists(select 1 from app.reports r where r.who=p_u and r.feed_id=f.id and r.about=v.who and r.line=v.line) then v.line end) order by v.yes desc, v.created_at)
      from app.call_votes v where v.feed_id=f.id and not app.blocked(p_u,v.who)),'[]'::jsonb)) end $$;

create or replace function app.feed_json(f app.feed, p_u uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare j jsonb := jsonb_build_object('id',f.id,'kind',f.kind,'who',f.who,'at',f.created_at,'body',f.body,'state',f.state,'data',f.data); v jsonb; p app.plans; q app.pieces;
begin
  if f.target is not null then j := j||jsonb_build_object('target',app.mini(f.target)); end if;
  if f.kind='ev' then
    j := j||jsonb_build_object('on',app.on_what(f.piece),'back',exists(select 1 from app.swipes where dater=f.dater and target=f.target and by_id=f.who and state in ('pulled','dumped')));
  elsif f.kind='card' then
    j := j||jsonb_build_object('vote',app.vote_for(f.dater,f.target,p_u),'mine',(select act from app.swipes where dater=f.dater and target=f.target and by_id=p_u and state<>'pulled'),
      'matched',p_u=f.dater and exists(select 1 from app.matches where a=least(f.dater,f.target) and b=greatest(f.dater,f.target)),
      'votes',coalesce((select jsonb_agg(jsonb_build_object('who',by_id,'act',act) order by created_at) from app.swipes where dater=f.dater and target=f.target and act<>'pass' and state='out' and (by_id<>f.dater or p_u=f.dater or shown)),'[]'::jsonb));
  elsif f.kind='call' then
    if p_u=f.target then return null; end if;
    j := j||jsonb_build_object('on',app.on_what(f.piece),'vote',app.vote_json(f,p_u));
  elsif f.kind='edit' then
    select * into q from app.pieces where id=f.piece; if q.id is not null then j := j||jsonb_build_object('piece',app.piece_json(q)); end if;
    if f.data?'photo' then j := j||jsonb_build_object('photo',(select path from app.pieces where id=(f.data->>'photo')::uuid)); end if;
  elsif f.kind='plan' then
    select * into p from app.plans where id=(f.data->>'plan')::uuid;
    if p.id is null or not (p_u=f.dater or p_u=any(p.told)) then return null; end if;
    j := j||jsonb_build_object('plan',jsonb_build_object('match',case when p_u=f.dater then p.match_id end,'at',p.starts_at,'check',p.check_at,'place',p.place,'told',to_jsonb(p.told),'state',p.state));
  end if;
  -- something this person reported: they see that it was there, and none of the words
  if f.kind in ('msg','card','edit','vch') and exists (select 1 from app.reports r where r.who=p_u and r.feed_id=f.id) then
    j := j||jsonb_build_object('body',null,'data',f.data-'q','hid',true); end if;
  return j;
end $$;

create function app.report_line(p_feed bigint, p_who uuid, p_reason text, p_note text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); f app.feed; l text;
begin
  perform app.limit_rate(v,'report',20,interval '1 day');
  select * into f from app.feed where id=p_feed;
  -- both are read the way the app reads them, so nobody can report, or test for, words they can't see
  if f.kind='call' then select x->>'line' into l from jsonb_array_elements(app.vote_json(f,v)->'votes') x where x->>'who'=p_who::text;
  elsif f.kind in ('msg','card','edit','vch') and f.who=p_who and app.in_crew(f.dater,v) then
    select concat_ws(': ',f.data->>'q',x->>'body') into l from jsonb_array_elements(app.feed_list(f.dater,v,p_feed+1,1)) x where (x->>'id')::bigint=p_feed and x->>'body' is not null;
  end if;
  if l is null or p_who=v then perform app.oops('That isn’t there any more'); end if;
  insert into app.reports(who,about,for_dater,reason,note,feed_id,line) values (v,p_who,f.dater,left(p_reason,60),left(p_note,500),p_feed,l);
  return jsonb_build_object('ok',true);
end $$;
-- words are looked at by hand. a report on them doesn't count toward hiding someone's dating profile.
create or replace function app.report(p_other uuid, p_reason text, p_note text default null, p_dater uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); n int;
begin
  perform app.limit_rate(v,'report',20,interval '1 day');
  if not exists (select 1 from app.profiles where id=p_other) or v=p_other then perform app.oops('They’re not here any more'); end if;
  insert into app.reports(who,about,reason,note,for_dater) values (v,p_other,left(p_reason,60),left(p_note,500),p_dater);
  perform app.block_person(p_other);
  -- three different people, or two for age: hidden until someone has looked
  select count(distinct who) into n from app.reports where about=p_other and line is null and handled_at is null;
  if n>=3 or (select count(distinct who) from app.reports where about=p_other and line is null and handled_at is null and reason='Under 18')>=2 then update app.profiles set hidden_at=coalesce(hidden_at,now()) where id=p_other; end if;
  return jsonb_build_object('ok',true);
end $$;

-- close the new function, then open it to signed-in people only
revoke execute on all functions in schema app from public;
create function public.report_line(p_feed bigint, p_who uuid, p_reason text, p_note text default null) returns jsonb language sql volatile security invoker set search_path='' as $$ select app.report_line(p_feed => p_feed, p_who => p_who, p_reason => p_reason, p_note => p_note) $$;
revoke all on function public.report_line(bigint,uuid,text,text) from public, anon;
grant execute on function public.report_line(bigint,uuid,text,text) to authenticated, service_role;
grant execute on function app.report_line(bigint,uuid,text,text) to authenticated;
-- replacing a function forgets this setting, so put it back
alter function app.report_line(bigint,uuid,text,text) set jit to off; alter function app.ring_ask(uuid) set jit to off;
alter function app.home() set jit to off; alter function app.report(uuid,text,text,uuid) set jit to off;
