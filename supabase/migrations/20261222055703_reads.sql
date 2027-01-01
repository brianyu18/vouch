-- What a phone may see. Every answer is built for the person asking: friends never see the dater's
-- likes, matches, chats or private swipes, and nobody is told what someone else does with a match.

create function app.first_photo(p_u uuid) returns text language sql stable security definer set search_path='' as $$
  select path from app.pieces where owner=p_u and kind='photo' and gone_at is null order by pos nulls last, created_at limit 1 $$;
create function app.face(p_u uuid) returns text language sql stable security definer set search_path='' as $$
  select coalesce((select avatar from app.profiles where id=p_u), app.first_photo(p_u)) $$;
create function app.piece_json(q app.pieces) returns jsonb language sql stable set search_path='' as $$
  select jsonb_strip_nulls(jsonb_build_object('id',q.id,'kind',q.kind,'path',q.path,'caption',q.caption,'q',q.question,'a',q.answer,'pos',q.pos)) $$;
-- who someone is, small enough for a chat bubble
create function app.mini(p_u uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',p.id,'name',p.first_name,'age',app.age(p.birthdate),'job',p.job,'photo',app.first_photo(p.id),
    'q',(select question from app.pieces where owner=p.id and kind='prompt' and pos is not null and gone_at is null order by pos limit 1),
    'a',(select answer from app.pieces where owner=p.id and kind='prompt' and pos is not null and gone_at is null order by pos limit 1),
    'here',app.seen(p.id)) from app.profiles p where p.id=p_u $$;
create function app.on_what(p_piece uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_strip_nulls(jsonb_build_object('kind',kind,'q',question,'a',answer)) from app.pieces where id=p_piece $$;

/* ---------- the string of real people between a dater and someone ---------- */
create function app.edge(p_a uuid, p_b uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('a',p_a,'b',p_b,'src',app.linked(p_a,p_b),'rel',x.rel,'years',x.years) from (select 1) o left join lateral (
    select rel, years from (select rel,years,1 o from app.crew where (dater=p_a and swiper=p_b or dater=p_b and swiper=p_a) and state='active' and rel is not null
      union all select rel,years,2 from app.vouches where state='ok' and (subject=p_a and by_id=p_b or subject=p_b and by_id=p_a)) z order by o limit 1) x on true $$;
create function app.web(p_d uuid, p_t uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p uuid[] := app.path(p_d,p_t); e jsonb := '[]'; n jsonb;
begin
  if p is null then return null; end if;
  select jsonb_agg(jsonb_build_object('id',u,'name',app.name(u),'photo',app.face(u)) order by o) into n from unnest(p) with ordinality x(u,o);
  for i in 1..cardinality(p)-1 loop e := e || app.edge(p[i],p[i+1]); end loop;
  return jsonb_build_object('nodes',n,'edges',e,'vouches',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'by',v.by_id,'name',app.name(v.by_id),'photo',app.face(v.by_id),'rel',v.rel,'years',v.years,'line',v.line) order by (v.by_id=any(p)) desc, v.created_at)
     from app.vouches v where v.subject=p_t and v.state='ok' and not app.blocked(v.by_id,p_d)),'[]'::jsonb),
     'can_ask', case when cardinality(p)>2 and app.in_crew(p_d,p[cardinality(p)-1]) then p[cardinality(p)-1] end);
end $$;

-- a card in the deck, or a full profile, as p_u sees it while swiping for p_d
create function app.person(p_d uuid, p_t uuid, p_u uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',t.id,'name',t.first_name,'age',app.age(t.birthdate),'job',t.job,'goal',t.goal,'habits',jsonb_build_object('Smoking',t.smoking,'Drinking',t.drinking,'Drugs',t.drugs),
    'miles',(select app.miles_between(d,t) from app.profiles d where d.id=p_d),
    'pieces',coalesce((select jsonb_agg(app.piece_json(q) order by q.pos) from app.pieces q where q.owner=t.id and q.pos is not null and q.gone_at is null),'[]'::jsonb),
    'web',app.web(p_d,t.id),
    'i_know',p_u<>p_d and app.linked(p_u,t.id) is not null and not exists (select 1 from app.vouches where subject=t.id and by_id=p_u),
    'asked',exists (select 1 from app.vouch_asks where dater=p_d and subject=t.id and state='open'),
    -- the dater's own swipes stay private unless they were made in the open
    'votes',coalesce((select jsonb_agg(jsonb_build_object('who',s.by_id,'name',app.name(s.by_id),'act',s.act) order by s.created_at) from app.swipes s
      where s.dater=p_d and s.target=t.id and s.act<>'pass' and s.state='out' and (s.by_id<>p_d or p_u=p_d or s.shown)),'[]'::jsonb),
    'mine',(select act from app.swipes where dater=p_d and target=t.id and by_id=p_u and state<>'pulled'),
    'call',exists (select 1 from app.feed where dater=p_d and target=t.id and kind='call' and state='open'),
    'matched',p_u=p_d and exists (select 1 from app.matches where a=least(p_d,t.id) and b=greatest(p_d,t.id) and ended_at is null))
  from app.profiles t where t.id=p_t $$;

-- "hide from my contacts": true when one of the two saved the other's number and asked not to meet people they saved
create function app.in_contacts(p_owner uuid, p_u uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from app.contact_hashes c join app.profiles o on o.id=p_u and c.h in (o.phone_h,o.email_h) where c.owner=p_owner and c.src='contacts') $$;
create function app.hidden_from(p_a uuid, p_b uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists (select 1 from app.profiles where id=p_a and hide_known) and app.in_contacts(p_a,p_b) or exists (select 1 from app.profiles where id=p_b and hide_known) and app.in_contacts(p_b,p_a) $$;
create function app.blocked_list() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',other,'name',app.name(other)) order by created_at desc),'[]') from app.blocks where who=app.me() $$;
create function app.deck(p_dater uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid := app.me(); d app.profiles; r jsonb;
begin
  perform app.need_crew(p_dater,v); select * into d from app.profiles where id=p_dater;
  if d.live_at is null then return '[]'; end if;
  with near as materialized (select * from app.reach(p_dater)),
  c as (
    select t.id, n.hops, app.miles_between(d,t) mi, t.seen_at from app.profiles t left join near n on n.id=t.id
    where t.dating and t.live_at is not null and not t.paused and t.hidden_at is null and t.banned_at is null and t.id not in (p_dater,v)
      and app.wants(d.show_me,t.gender) and app.wants(t.show_me,d.gender)
      and app.age(t.birthdate) between d.lo and d.hi and app.age(d.birthdate) between t.lo and t.hi
      and coalesce(app.miles_between(d,t),0)<=least(d.miles,t.miles) and (d.circle<>'Only' or n.id is not null)
      and not app.hidden_from(p_dater,t.id) and not (v<>p_dater and t.hide_known and app.in_contacts(t.id,v))
      and not exists (select 1 from app.crew k where k.dater=p_dater and k.swiper=t.id and k.state='active')
      and not exists (select 1 from app.blocks b where b.who in (p_dater,v) and b.other=t.id or b.who=t.id and b.other in (p_dater,v))
      and not exists (select 1 from app.swipes s where s.dater=p_dater and s.target=t.id and (s.by_id=v and s.state<>'pulled' or s.by_id=p_dater and s.act='pass'))
      and not exists (select 1 from app.matches m where m.a=least(p_dater,t.id) and m.b=greatest(p_dater,t.id))
    order by case when d.circle='First' then n.hops is null else false end, t.seen_at desc limit 20)
  select coalesce(jsonb_agg(app.person(p_dater,c.id,v) order by case when d.circle='First' then c.hops is null else false end, c.seen_at desc),'[]') into r from c;
  return r;
end $$;
create function app.see_person(p_dater uuid, p_target uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid := app.me();
begin
  perform app.need_crew(p_dater,v);
  if app.blocked(v,p_target) or app.blocked(p_dater,p_target) or not (app.seen(p_target) or v=p_dater and exists (select 1 from app.matches where a=least(v,p_target) and b=greatest(v,p_target) and ended_at is null)) then perform app.oops('They’re not available any more'); end if;
  return app.person(p_dater,p_target,v);
end $$;

/* ---------- the crew: chat, heads and what's left ---------- */
create function app.feed_json(f app.feed, p_u uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare j jsonb := jsonb_build_object('id',f.id,'kind',f.kind,'who',f.who,'at',f.created_at,'body',f.body,'state',f.state,'data',f.data); v jsonb; p app.plans; q app.pieces;
begin
  if f.target is not null then j := j||jsonb_build_object('target',app.mini(f.target)); end if;
  if f.kind='ev' then
    j := j||jsonb_build_object('on',app.on_what(f.piece),'back',exists(select 1 from app.swipes where dater=f.dater and target=f.target and by_id=f.who and state in ('pulled','dumped')));
  elsif f.kind='card' then
    j := j||jsonb_build_object('mine',(select act from app.swipes where dater=f.dater and target=f.target and by_id=p_u and state<>'pulled'),
      'matched',p_u=f.dater and exists(select 1 from app.matches where a=least(f.dater,f.target) and b=greatest(f.dater,f.target)),
      'votes',coalesce((select jsonb_agg(jsonb_build_object('who',by_id,'act',act) order by created_at) from app.swipes where dater=f.dater and target=f.target and act<>'pass' and state='out' and (by_id<>f.dater or p_u=f.dater or shown)),'[]'::jsonb));
  elsif f.kind='call' then
    j := j||jsonb_build_object('yes',coalesce((select jsonb_agg(who order by created_at) from app.call_votes where feed_id=f.id and yes),'[]'::jsonb),
      'mine',(select yes from app.call_votes where feed_id=f.id and who=p_u),'need',least(2,(select count(*) from app.swipers(f.dater))));
  elsif f.kind='edit' then
    select * into q from app.pieces where id=f.piece; if q.id is not null then j := j||jsonb_build_object('piece',app.piece_json(q)); end if;
    if f.data?'photo' then j := j||jsonb_build_object('photo',(select path from app.pieces where id=(f.data->>'photo')::uuid)); end if;
  elsif f.kind='plan' then
    select * into p from app.plans where id=(f.data->>'plan')::uuid;
    if p.id is null or not (p_u=f.dater or p_u=any(p.told)) then return null; end if;
    j := j||jsonb_build_object('plan',jsonb_build_object('match',case when p_u=f.dater then p.match_id end,'at',p.starts_at,'check',p.check_at,'place',p.place,'told',to_jsonb(p.told),'state',p.state));
  end if;
  return j;
end $$;

create function app.feed_list(p_d uuid, p_u uuid, p_before bigint, p_max int) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(j order by id),'[]') from (select f.id, app.feed_json(f,p_u) j from app.feed f
    where f.dater=p_d and not f.gone and (p_before is null or f.id<p_before) and f.id>coalesce((select feed_from from app.crew where dater=p_d and swiper=p_u),0)
      and (f.who is null or not app.blocked(p_u,f.who)) order by f.id desc limit p_max) x where j is not null $$;
create function app.older(p_dater uuid, p_before bigint) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid := app.me(); begin perform app.need_crew(p_dater,v); return app.feed_list(p_dater,v,p_before,40); end $$;

create function app.unread(p_d uuid, p_u uuid) returns int language sql stable security definer set search_path='' as $$
  select count(*)::int from app.feed f where f.dater=p_d and not f.gone and f.who is distinct from p_u and f.kind not in ('sys','plan')
    and f.id>(case when p_u=p_d then (select feed_read from app.profiles where id=p_d) else (select feed_read from app.crew where dater=p_d and swiper=p_u) end) $$;

create function app.crew_state(p_dater uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); d app.profiles; own boolean := v=p_dater; r jsonb;
begin
  perform app.need_crew(p_dater,v); perform app.roll(p_dater); select * into d from app.profiles where id=p_dater;
  select jsonb_build_object('dater',p_dater,'name',d.first_name,'photo',app.face(p_dater),'live',d.live_at is not null,'premium',app.premium(p_dater),'mine',own,
    'max',app.max_crew(p_dater),
    'heads',(select jsonb_agg(h order by o, jn) from (
      select 0 o, c.joined_at jn, jsonb_build_object('id',c.swiper,'name',app.name(c.swiper),'photo',app.face(c.swiper),'color',c.color,'guest',c.guest,'ends_at',c.ends_at,
        'kiss',app.left_for(p_dater,c.swiper,'kiss'),'all',(select alloc from app.budgets where dater=p_dater and who=c.swiper and kind='kiss' and period=app.period(p_dater,'kiss')),
        'date',app.left_for(p_dater,c.swiper,'date'),'next',c.next_slice,'slice',c.slice)
        || case when own then jsonb_build_object('hold',c.hold,'hours',c.hold_hours,'mute',c.mute,'rel',c.rel,'years',c.years) when c.swiper=v then jsonb_build_object('hold',c.hold) else '{}'::jsonb end h
      from app.swipers(p_dater) c
      union all select 1, now(), jsonb_build_object('id',p_dater,'name',d.first_name,'photo',app.face(p_dater),'color',-1,'kiss',app.left_for(p_dater,p_dater,'kiss'),
        'all',(select alloc from app.budgets where dater=p_dater and who=p_dater and kind='kiss' and period=app.period(p_dater,'kiss')),'date',app.left_for(p_dater,p_dater,'date'),
        'next',greatest(0,25-coalesce((select sum(next_slice) from app.swipers(p_dater)),0)),'slice',greatest(0,25-coalesce((select sum(slice) from app.swipers(p_dater)),0)))) x),
    'unread',app.unread(p_dater,v),'feed',app.feed_list(p_dater,v,null,60)) into r;
  if own then r := r||jsonb_build_object('held',(select count(*) from app.swipes where dater=v and state='held'),'picks',(select count(*) from app.sides s join app.matches m on m.id=s.match_id where s.who=v and s.state='new' and m.ended_at is null and app.seen(s.other))); end if;
  return r;
end $$;

/* ---------- home: who am I, and what needs me ---------- */
create function app.home() returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := auth.uid(); p app.profiles; r jsonb;
begin
  if v is null then perform app.oops('Sign in first'); end if;
  select * into p from app.profiles where id=v;
  if p.id is null then return jsonb_build_object('me',null); end if;
  if p.banned_at is not null then return jsonb_build_object('me',null,'closed',true); end if;
  update app.profiles set seen_at=now() where id=v and seen_at<now()-interval '10 minutes';
  select jsonb_build_object('me',jsonb_build_object('id',v,'name',p.first_name,'age',app.age(p.birthdate),'gender',p.gender,'show_me',p.show_me,'goal',p.goal,'job',p.job,'smoking',p.smoking,'drinking',p.drinking,'drugs',p.drugs,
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

/* ---------- pitches ---------- */
create function app.pool(p_dater uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid := app.me();
begin
  perform app.need_crew(p_dater,v);
  return jsonb_build_object('id',p_dater,'name',app.name(p_dater),'age',(select app.age(birthdate) from app.profiles where id=p_dater),'live',(select live_at is not null from app.profiles where id=p_dater),
    'pieces',coalesce((select jsonb_agg(app.piece_json(q) order by q.created_at) from app.pieces q where owner=p_dater and gone_at is null),'[]'::jsonb),
    'i_vouched',exists(select 1 from app.vouches where subject=p_dater and by_id=v),
    'pitch',(select jsonb_build_object('pieces',to_jsonb(pieces),'note',note) from app.pitches where dater=p_dater and swiper=v));
end $$;
create function app.pitches_in() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',c.swiper,'name',app.name(c.swiper),'photo',app.face(c.swiper),'color',c.color,'in',p.swiper is not null,'note',p.note,'pieces',to_jsonb(p.pieces)) order by c.joined_at),'[]')
  from app.swipers(app.me()) c left join app.pitches p on p.dater=c.dater and p.swiper=c.swiper $$;

/* ---------- only for the dater ---------- */
create function app.held_list() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'by',s.by_id,'by_name',app.name(s.by_id),'act',s.act,'opener',s.opener,'release_at',s.release_at,'on',app.on_what(s.piece),'target',app.mini(s.target)) order by s.release_at nulls last),'[]')
  from app.swipes s where s.dater=app.me() and s.state='held' $$;
create function app.side_json(s app.sides) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('match',s.match_id,'state',s.state,'by',s.by_id,'by_name',app.name(s.by_id),'act',s.act,'on',app.on_what(s.piece),'opener',s.opener,'shared',s.shared,'person',app.mini(s.other),
    'votes',coalesce((select jsonb_agg(jsonb_build_object('who',x.by_id,'name',app.name(x.by_id),'photo',app.face(x.by_id),'act',x.act) order by (x.by_id=s.by_id) desc, x.created_at) from app.swipes x where x.dater=s.who and x.target=s.other and x.act<>'pass' and x.state='out'),'[]'::jsonb)) $$;
create function app.picks() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(app.side_json(s)||jsonb_build_object('web',app.web(s.who,s.other)) order by (s.state='hold'), m.created_at desc),'[]')
  from app.sides s join app.matches m on m.id=s.match_id where s.who=app.me() and s.state in ('new','hold') and m.ended_at is null and app.seen(s.other) $$;
create function app.matches_list() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(app.side_json(s)||jsonb_build_object('last',(select jsonb_build_object('mine',l.who=s.who,'body',l.body,'at',l.created_at) from app.messages l where l.match_id=s.match_id and l.who is not null order by l.id desc limit 1),
      'unread',exists(select 1 from app.messages x where x.match_id=s.match_id and x.id>s.read_id and x.who is distinct from s.who),
      'ring',exists(select 1 from app.rings r where r.match_id=s.match_id and r.to_id=s.who and r.state='asked' and r.expires_at>now()))
      order by coalesce((select max(id) from app.messages where match_id=s.match_id),0) desc),'[]')
  from app.sides s join app.matches m on m.id=s.match_id where s.who=app.me() and s.state='open' and m.ended_at is null $$;
create function app.match_state(p_match uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid := app.me(); s app.sides := app.my_side(p_match,v);
begin
  return app.side_json(s)||jsonb_build_object('vouch',(select jsonb_build_object('name',app.name(o.by_id)) from app.vouches o where o.subject=s.other and o.state='ok' and app.path(v,s.other) is not null order by o.created_at limit 1),
    'texts',coalesce((select jsonb_agg(jsonb_build_object('id',id,'mine',case when who is null then null else who=v end,'body',body,'at',created_at) order by id) from (select * from app.messages where match_id=p_match order by id desc limit 200) x),'[]'::jsonb),
    'ring',(select app.ring_json(r,v) from app.rings r where r.match_id=p_match and r.state in ('asked','later','yes') and r.expires_at>now() order by created_at desc limit 1),
    'rings_left',app.rings_left(v),'rings_all',case when app.premium(v) then 3 else 1 end,
    'plan',(select jsonb_build_object('at',starts_at,'check',check_at,'place',place,'told',to_jsonb(told),'state',state) from app.plans where match_id=p_match and dater=v));
end $$;
-- free: how many. premium: who. the server never sends the faces to a phone that hasn't paid.
create function app.likes() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid := app.me(); ids uuid[];
begin
  select array_agg(id) into ids from (select distinct s.dater id from app.swipes s where s.target=v and s.state='out' and s.act<>'pass' and app.seen(s.dater) and not app.blocked(v,s.dater)
    and not exists (select 1 from app.swipes x where x.dater=s.dater and x.target=v and x.by_id=s.dater and x.act='pass')
    and not exists (select 1 from app.swipes x where x.dater=v and x.target=s.dater and x.by_id=v)
    and not exists (select 1 from app.matches m where m.a=least(v,s.dater) and m.b=greatest(v,s.dater))) q;
  return jsonb_build_object('n',coalesce(cardinality(ids),0),'people',case when app.premium(v) then coalesce((select jsonb_agg(app.mini(u)) from unnest(ids) u),'[]'::jsonb) end);
end $$;
create function app.member(p_swiper uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid := app.me();
begin
  if not app.in_crew(v,p_swiper) then perform app.oops('They’re not on your crew'); end if;
  return jsonb_build_object('swipes_for',(select count(*) from app.crew where swiper=p_swiper and state='active' and (ends_at is null or ends_at>now())),
    'score',case when app.premium(v) then jsonb_build_object('picks',(select count(*) from app.swipes where dater=v and by_id=p_swiper and act<>'pass' and state='out'),'hits',(select count(*) from app.sides where who=v and by_id=p_swiper)) end);
end $$;
create function app.activity() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid := app.me();
begin
  return jsonb_build_object('matches',coalesce((select jsonb_agg(app.side_json(s) order by m.created_at desc) from app.sides s join app.matches m on m.id=s.match_id where s.who=v and m.ended_at is null and s.state<>'dumped'),'[]'::jsonb),
    'swipes',coalesce((select jsonb_agg(j) from (select jsonb_build_object('who',s.by_id,'name',app.name(s.by_id),'photo',app.face(s.by_id),'act',s.act,'on',app.on_what(s.piece),'target',app.mini(s.target),'at',s.created_at) j from app.swipes s where s.dater=v and s.act<>'pass' and s.state='out' order by s.created_at desc limit 60) x),'[]'::jsonb));
end $$;
create function app.insights() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid := app.me(); t int; r jsonb;
begin
  select count(*) into t from app.swipes where target=v and state='out' and act<>'pass' and piece is not null;
  select coalesce(jsonb_agg(jsonb_build_object('piece',app.piece_json(q),'pct',case when t=0 then 0 when not app.premium(v) and q.pos>2 then null else round(100.0*(select count(*) from app.swipes s where s.target=v and s.piece=q.id and s.state='out' and s.act<>'pass')/t) end) order by q.pos),'[]') into r
    from app.pieces q where q.owner=v and q.pos is not null and q.gone_at is null;
  return jsonb_build_object('total',t,'pieces',r);
end $$;

/* ---------- only for the friend: how their own picks did ---------- */
create function app.results(p_dater uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid := app.me();
begin
  perform app.need_crew(p_dater,v);
  return coalesce((select jsonb_agg(j) from (select jsonb_build_object('id',s.id,'act',s.act,'target',app.mini(s.target),'at',s.created_at,
      'state',case when s.state='held' then 'hold' when s.state in ('dumped','pulled') then 'no'
        when not coalesce((select mute from app.crew where dater=p_dater and swiper=v),false) and exists (select 1 from app.sides x where x.who=p_dater and x.other=s.target and x.by_id=v) then 'match' else 'out' end) j
    from app.swipes s where s.dater=p_dater and s.by_id=v and s.act<>'pass' order by s.created_at desc limit 100) x),'[]'::jsonb);
end $$;
create function app.my_vouches() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid := app.me();
begin
  return jsonb_build_object('list',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'by',o.by_id,'name',app.name(o.by_id),'photo',app.face(o.by_id),'rel',o.rel,'years',o.years,'line',o.line,'state',o.state) order by (o.state='waiting') desc,o.created_at) from app.vouches o where subject=v and state<>'no'),'[]'::jsonb),
    'can_ask',coalesce((select jsonb_agg(jsonb_build_object('id',c.swiper,'name',app.name(c.swiper),'asked',exists(select 1 from app.vouch_asks a where a.dater=v and a.subject=v and a.by_id=c.swiper and a.state='open'))) from app.swipers(v) c where not c.guest and not exists(select 1 from app.vouches o where o.subject=v and o.by_id=c.swiper and o.state<>'no')),'[]'::jsonb));
end $$;
-- people the dater could ask onto the crew: real links who are already here
create function app.friends_here() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid := app.me();
begin
  return jsonb_build_object('people',coalesce((select jsonb_agg(jsonb_build_object('id',o,'name',app.name(o),'photo',app.face(o),'src',s,'state',(select state from app.crew where dater=v and swiper=o))) from (select k.other o, min(k.src) s from app.knows(v) k where not app.blocked(v,k.other) and (k.src='crew' or not app.hidden_from(v,k.other)) and not exists (select 1 from app.profiles where id=k.other and (banned_at is not null or hidden_at is not null)) group by k.other limit 200) x),'[]'::jsonb),
    'contacts',(select count(*) from app.links where src='contacts' and v in (a,b)),'ig',(select count(*) from app.links where src='ig' and v in (a,b)),'fb',(select count(*) from app.links where src='fb' and v in (a,b)),
    'reach',(select count(*) from app.reach(v) r where app.seen(r.id)));
end $$;

/* ---------- photos ---------- */
-- the file names can't be guessed; on top of that, only people who may see the person may open them
create function app.can_see(p_path text) returns boolean language plpgsql stable security definer set search_path='' as $$
declare v uuid := auth.uid(); o uuid; q app.pieces;
begin
  begin o := split_part(p_path,'/',1)::uuid; exception when others then return false; end;
  if v is null then return false; end if; if o=v then return true; end if;
  if app.blocked(v,o) or exists (select 1 from app.profiles where id=v and banned_at is not null) then return false; end if;
  if exists (select 1 from app.profiles where id=o and avatar=p_path and banned_at is null) then return true; end if;
  select * into q from app.pieces where path=p_path and owner=o limit 1; if q.id is null then return false; end if;
  if app.in_crew(o,v) then return true; end if;
  return q.gone_at is null and (q.pos is not null or p_path=app.first_photo(o)) and exists (select 1 from app.profiles where id=o and hidden_at is null and banned_at is null);
end $$;
-- the private channel of a call, for the two people in it
create function app.can_hear(p_topic text) returns boolean language plpgsql stable security definer set search_path='' as $$
begin
  if p_topic='user:'||auth.uid() then return true; end if;
  return p_topic like 'call:%' and exists (select 1 from app.rings where 'call:'||id=p_topic and auth.uid() in (from_id,to_id) and state='yes' and expires_at>now());
end $$;
