-- "Item?" takes the strong swipe's place, and the crew votes on it.
-- It goes out right away as a like, exactly as before. The vote never blocks, delays or changes that like: it only tells the
-- dater who on the crew agrees and who doesn't. More than half the crew, and never fewer than two, makes it the crew's call.
-- The other person, and anyone swiping for them, never gets a vote, a name or a count: every answer goes through vote_json.
-- Inside the database the strong swipe is still called 'date'. The old crew's call, which sent a Kiss after two yeses, folds into this.

insert into app.settings values ('strong_a_week', 1, 'how many strong swipes each head on a crew gets a week, the dater included');

alter table app.call_votes add column line text check (char_length(line)<=80), add column swiped boolean not null default false;  -- swiped: agreed from the deck, so Undo takes it back

drop function public.start_call(uuid,uuid); drop function app.start_call(uuid,uuid);
drop function public.vote_call(bigint,boolean); drop function app.vote_call(bigint,boolean);
drop function app.settle(bigint);

-- how many friends have to agree. guests can say what they think, but a guest pass can be bought, so it doesn't count.
create function app.vote_need(p_d uuid) returns int language sql stable security definer set search_path='' as $$
  select greatest(2, count(*)/2+1)::int from app.swipers(p_d) where not guest $$;
create function app.live_vote(p_d uuid, p_t uuid) returns bigint language sql stable security definer set search_path='' as $$
  select id from app.feed where dater=p_d and target=p_t and kind='call' and state in ('open','called') and not gone order by id desc limit 1 $$;

-- the one way a vote is ever read. only the dater and their crew get an answer, and never the person it's about.
create function app.vote_json(f app.feed, p_u uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select case when f.id is null or p_u=f.target or not app.in_crew(f.dater,p_u) then null else jsonb_build_object('id',f.id,'by',f.who,
    'live',f.state in ('open','called') and not f.gone,'called',f.state='called','need',app.vote_need(f.dater),
    'mine',(select yes from app.call_votes where feed_id=f.id and who=p_u),
    'votes',coalesce((select jsonb_agg(jsonb_build_object('who',v.who,'name',app.name(v.who),'photo',app.face(v.who),'yes',v.yes,'line',v.line) order by v.yes desc, v.created_at)
      from app.call_votes v where v.feed_id=f.id and not app.blocked(p_u,v.who)),'[]'::jsonb)) end $$;
create function app.vote_for(p_d uuid, p_t uuid, p_u uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select app.vote_json(f,p_u) from app.feed f where f.id=app.live_vote(p_d,p_t) $$;

-- counts again after every vote. the dater hears once, when it becomes the crew's call.
create function app.tally(p_feed bigint) returns void language plpgsql security definer set search_path='' as $$
declare f app.feed; y int; v_now text;
begin
  select * into f from app.feed where id=p_feed; if f.state not in ('open','called') then return; end if;
  select count(*) into y from app.call_votes v join app.swipers(f.dater) c on c.swiper=v.who where v.feed_id=p_feed and v.yes and not c.guest;
  v_now := case when y>=app.vote_need(f.dater) then 'called' else 'open' end;
  if v_now<>f.state then
    update app.feed set state=v_now where id=p_feed;
    if v_now='called' then perform app.push(f.dater,'Your crew','They’re calling it: you and '||app.name(f.target),'/crew','swipes'); end if;
  end if;
end $$;
create function app.cast_vote(p_feed bigint, p_who uuid, p_yes boolean, p_line text default null, p_swiped boolean default false) returns void language plpgsql security definer set search_path='' as $$
begin
  insert into app.call_votes(feed_id,who,yes,line,swiped) values (p_feed,p_who,p_yes,nullif(left(trim(p_line),80),''),p_swiped)
    on conflict (feed_id,who) do update set yes=excluded.yes, line=case when p_line is not null then excluded.line when app.call_votes.yes=excluded.yes then app.call_votes.line end, swiped=app.call_votes.swiped or excluded.swiped;
  perform app.tally(p_feed);
end $$;

-- agree, disagree, change your mind, or add a line on why. the dater reads it, they don't vote.
create function app.vote_call(p_feed bigint, p_yes boolean, p_line text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); f app.feed;
begin
  select * into f from app.feed where id=p_feed and kind='call' and not gone;
  if f.id is null then perform app.oops('That vote is over'); end if;
  perform app.need_crew(f.dater,v); perform app.limit_rate(v,'vote',60,interval '1 minute'); perform app.lock_dater(f.dater);
  select * into f from app.feed where id=p_feed;
  if f.gone or f.state not in ('open','called') or not app.seen(f.target) then perform app.oops('That vote is over'); end if;
  if v=f.dater then perform app.oops('Your crew votes. You decide.'); end if;
  if v=f.target or app.blocked(v,f.target) then perform app.oops('They’re not available any more'); end if;
  if v=f.who and not p_yes then perform app.oops('It was your idea. Undo the swipe instead.'); end if;
  perform app.cast_vote(p_feed,v,p_yes,p_line); perform app.ping_crew(f.dater);
  return jsonb_build_object('ok',true);
end $$;

-- a swipe the crew hears about: a line in the chat, or a vote when it's the strong one and there's someone to ask
create function app.announce(p_d uuid, p_by uuid, p_t uuid, p_act text, p_piece uuid) returns bigint language plpgsql security definer set search_path='' as $$
declare v bigint := app.live_vote(p_d,p_t); f bigint; ask boolean;
begin
  ask := p_act='date' and v is null and (select count(*) from app.swipers(p_d) where not guest and swiper<>p_by) >= case when p_by=p_d then 2 else 1 end;
  if ask then
    f := app.say(p_d,p_by,'call',null,p_t,p_piece,jsonb_build_object('act',p_act),'open');
    if p_by<>p_d then perform app.cast_vote(f,p_by,true); end if;
  elsif p_by=p_d then return null;   -- nobody to ask, so the dater's own swipe stays private
  else
    if p_act='date' and v is not null then perform app.cast_vote(v,p_by,true); end if;
    f := app.say(p_d,p_by,'ev',null,p_t,p_piece,jsonb_build_object('act',p_act));
  end if;
  perform app.push(u,app.name(p_d)||'’s crew',app.name(p_by)||case p_act when 'date' then ' said Item? about ' else ' kissed ' end||app.name(p_t)||case when ask and u<>p_d then '. Do you see it?' else '' end,case when u=p_d then '/crew' else '/crew/'||p_d end,'swipes')
    from (select p_d u union all select swiper from app.swipers(p_d)) x where u<>p_by and u<>p_t;
  return f;
end $$;

/* ---------- from here on: the functions from the earlier migrations, with only what the vote changes ---------- */
create or replace function app.roll(p_d uuid) returns void language plpgsql security definer set search_path='' as $$
declare day date := app.period(p_d,'kiss'); wk date := app.period(p_d,'date');
begin
  perform app.lock_dater(p_d);
  if not exists (select 1 from app.budgets where dater=p_d and kind='kiss' and period=day) then
    update app.crew set slice=next_slice where dater=p_d and state='active';
    insert into app.budgets(dater,who,kind,period,alloc) select p_d, swiper,'kiss',day,slice from app.swipers(p_d);
    insert into app.budgets(dater,who,kind,period,alloc) select p_d,p_d,'kiss',day, greatest(0,25-coalesce(sum(slice),0)) from app.swipers(p_d);
  end if;
  if not exists (select 1 from app.budgets where dater=p_d and kind='date' and period=wk) then
    insert into app.budgets(dater,who,kind,period,alloc) select p_d,u,'date',wk,app.setting('strong_a_week') from (select p_d u union select swiper from app.swipers(p_d) where not guest) x;
  end if;
end $$;

create or replace function app.seat(p_d uuid, p_u uuid, p_guest boolean, p_rel text, p_years text) returns void language plpgsql security definer set search_path='' as $$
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
  -- their strong swipes for the week, once: leaving and coming back doesn't mint another
  if not p_guest then insert into app.budgets(dater,who,kind,period,alloc) values (p_d,p_u,'date',app.period(p_d,'date'),app.setting('strong_a_week')) on conflict do nothing; end if;
  perform app.say(p_d,null,'sys',app.name(p_u)||case when p_guest then ' is here on a guest pass' else ' joined the crew' end);
  perform app.push(p_d,app.name(p_u)||' said yes','They’re on your crew.','/crew');
end $$;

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
    perform app.ping(s.dater,'match',m::text);
    perform app.push(s.dater,'Someone kissed back','Open the app to see who. Nothing is sent until you say so.','/picks','picks');
    if s.by_id<>s.dater and exists (select 1 from app.crew where dater=s.dater and swiper=s.by_id and state='active' and not mute) then
      perform app.ping(s.by_id,'results',s.dater::text);
      perform app.push(s.by_id, app.name(s.dater)||'’s crew','Your pick worked. It’s a match.','/crew/'||s.dater||'?tab=picks','picks');
    end if;
  end loop;
  return m;
end $$;

create or replace function app.pull_back(p_d uuid, p_t uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  update app.swipes set state=case state when 'held' then 'dumped' else 'pulled' end where dater=p_d and target=p_t and by_id<>p_d and act<>'pass' and state in ('held','out');
  update app.feed set state='off' where dater=p_d and target=p_t and kind='call' and state in ('open','called');
end $$;

create or replace function app.record_swipe(p_d uuid, p_by uuid, p_t uuid, p_act text, p_piece uuid default null, p_opener text default null, p_shown boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d app.profiles; t app.profiles; c app.crew; v_payer uuid; v_id uuid; v_held boolean := false; v_feed bigint;
begin
  perform app.need_crew(p_d,p_by); perform app.lock_dater(p_d);
  select * into d from app.profiles where id=p_d; select * into t from app.profiles where id=p_t;
  if p_act not in ('pass','kiss','date') then perform app.oops('Unknown swipe'); end if;
  if d.live_at is null or not d.dating then perform app.oops('This profile isn’t live yet'); end if;
  if d.hidden_at is not null then perform app.oops('This profile is on hold while we look into a report'); end if;
  if p_t in (p_d,p_by) or app.in_crew(p_d,p_t) or not app.seen(p_t) or app.blocked(p_d,p_t) or app.blocked(p_by,p_t) then perform app.oops('They’re not available any more'); end if;
  if not (app.wants(d.show_me,t.gender) and app.wants(t.show_me,d.gender)) then perform app.oops('They’re not available any more'); end if;
  if exists (select 1 from app.matches where a=least(p_d,p_t) and b=greatest(p_d,p_t)) then perform app.oops('Already a match'); end if;
  if exists (select 1 from app.swipes where dater=p_d and target=p_t and by_id=p_by and state<>'pulled') then perform app.oops('You already swiped on '||t.first_name); end if;
  if p_by<>p_d and exists (select 1 from app.swipes where dater=p_d and target=p_t and by_id=p_d and act='pass') then perform app.oops(d.first_name||' passed on them'); end if;
  -- the crew is already voting on them: a second strong swipe agrees, and costs nothing
  if p_act='date' and p_by<>p_d then
    v_feed := app.live_vote(p_d,p_t);
    if v_feed is not null then perform app.cast_vote(v_feed,p_by,true,null,true); perform app.ping_crew(p_d); return jsonb_build_object('ok',true,'held',false,'agreed',true); end if;
  end if;
  if p_piece is not null and not exists (select 1 from app.pieces where id=p_piece and owner=p_t and pos is not null and gone_at is null) then p_piece := null; end if;
  if p_act<>'pass' then
    v_payer := app.pay(p_d,p_by,p_act);
    if v_payer is null then
      perform app.oops(case when p_act='date' then case when p_by=p_d then 'No Item? calls left this week' else 'Your Item? is spent. '||d.first_name||' can hand you another.' end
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
    if p_by<>p_d or (p_act='date' and p_shown) then v_feed := app.announce(p_d,p_by,p_t,p_act,p_piece); update app.swipes set feed_id=v_feed where id=v_id; end if;
    perform app.try_match(p_d,p_t);
  end if;
  perform app.ping_crew(p_d);
  return jsonb_build_object('ok',true,'held',v_held,'vote',exists (select 1 from app.feed where id=v_feed and kind='call'),'paid_by',case when v_payer is distinct from p_by then app.name(v_payer) end);
end $$;

create or replace function app.release(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare s app.swipes; f bigint;
begin
  select * into s from app.swipes where id=p_id; perform app.lock_dater(s.dater);
  update app.swipes set state='out', release_at=null where id=p_id and state='held' returning * into s;
  if s.id is null then return; end if;
  f := app.announce(s.dater,s.by_id,s.target,s.act,s.piece);
  update app.swipes set feed_id=f where id=p_id;
  perform app.try_match(s.dater,s.target);
end $$;

create or replace function app.close_seat(p_d uuid, p_u uuid) returns void language plpgsql security definer set search_path='' as $$
declare n int;
begin
  perform app.roll(p_d);
  update app.swipes set state='dumped' where dater=p_d and by_id=p_u and state='held';
  update app.feed set state='gone', gone=true where dater=p_d and who=p_u and kind='edit' and state='open';
  update app.feed set state='off' where dater=p_d and who=p_u and kind='askk' and state='open';
  select alloc-spent into n from app.budgets where dater=p_d and who=p_u and kind='kiss' and period=app.period(p_d,'kiss');
  if n>0 then
    update app.budgets set alloc=spent where dater=p_d and who=p_u and kind='kiss' and period=app.period(p_d,'kiss');
    update app.budgets set alloc=alloc+n where dater=p_d and who=p_d and kind='kiss' and period=app.period(p_d,'kiss');
  end if;
  update app.budgets set alloc=spent where dater=p_d and who=p_u and kind='date' and period=app.period(p_d,'date');
  delete from app.vouch_asks where dater=p_d and by_id=p_u;
end $$;

create or replace function app.undo_swipe(p_dater uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); s app.swipes; c record;
begin
  perform app.need_crew(p_dater,v); perform app.lock_dater(p_dater);
  select * into s from app.swipes where dater=p_dater and by_id=v and created_at>now()-interval '1 day' and state in ('out','held') order by created_at desc limit 1;
  -- agreeing with a friend from the deck comes back the same way a swipe does
  select cv.feed_id, cv.created_at at, f.target into c from app.call_votes cv join app.feed f on f.id=cv.feed_id where cv.who=v and cv.swiped and f.dater=p_dater and not f.gone and cv.created_at>now()-interval '1 day' order by cv.created_at desc limit 1;
  if c.feed_id is not null and (s.id is null or c.at>s.created_at) then
    delete from app.call_votes where feed_id=c.feed_id and who=v; perform app.tally(c.feed_id); perform app.ping_crew(p_dater);
    return jsonb_build_object('ok',true,'id',c.target,'name',app.name(c.target));
  end if;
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

create or replace function app.react(p_feed bigint, p_more boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); f app.feed; back boolean := false;
begin
  select * into f from app.feed where id=p_feed and kind in ('ev','call') and not gone;
  if f.id is null or f.dater<>v then perform app.oops('That swipe was taken back'); end if;
  if f.who=v then perform app.oops('That one’s yours. Undo it from your deck.'); end if;
  perform app.lock_dater(v);
  perform app.say(v,v,'msg',case when p_more then 'More like '||app.name(f.target)||', please' else app.name(f.target)||'? Not my type at all' end);
  if not p_more and not exists (select 1 from app.matches where a=least(v,f.target) and b=greatest(v,f.target)) then
    insert into app.swipes(dater,target,by_id,act) values (v,f.target,v,'pass') on conflict (dater,target,by_id) do update set act='pass', state='out';
    perform app.pull_back(v,f.target); back := true; perform app.ping(f.who,'results',v::text);
  end if;
  return jsonb_build_object('ok',true,'back',back);
end $$;

create or replace function app.hand_date(p_from uuid, p_to uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); w date;
begin
  perform app.roll(v); w := app.period(v,'date');
  if p_from=p_to or not app.in_crew(v,p_from) or not app.in_crew(v,p_to) then perform app.oops('Pick someone on your crew'); end if;
  update app.budgets set alloc=alloc-1 where dater=v and who=p_from and kind='date' and period=w and alloc>spent;
  if not found then perform app.oops('That one is already spent'); end if;
  insert into app.budgets(dater,who,kind,period,alloc) values (v,p_to,'date',w,1) on conflict (dater,kind,period,who) do update set alloc=app.budgets.alloc+1;
  perform app.ping_crew(v); return jsonb_build_object('ok',true);
end $$;

create or replace function app.person(p_d uuid, p_t uuid, p_u uuid) returns jsonb language sql stable security definer set search_path='' as $$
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
    'vote',app.vote_for(p_d,t.id,p_u),
    'matched',p_u=p_d and exists (select 1 from app.matches where a=least(p_d,t.id) and b=greatest(p_d,t.id) and ended_at is null))
  from app.profiles t where t.id=p_t $$;

create or replace function app.deck(p_dater uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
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
      and not exists (select 1 from app.call_votes cv join app.feed f on f.id=cv.feed_id where cv.who=v and f.dater=p_dater and f.target=t.id and f.state in ('open','called') and not f.gone)
      and not exists (select 1 from app.matches m where m.a=least(p_dater,t.id) and m.b=greatest(p_dater,t.id))
    order by case when d.circle='First' then n.hops is null else false end, t.seen_at desc limit 20)
  select coalesce(jsonb_agg(app.person(p_dater,c.id,v) order by case when d.circle='First' then c.hops is null else false end, c.seen_at desc),'[]') into r from c;
  return r;
end $$;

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
  return j;
end $$;

create or replace function app.side_json(s app.sides) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('match',s.match_id,'state',s.state,'by',s.by_id,'by_name',app.name(s.by_id),'act',s.act,'on',app.on_what(s.piece),'opener',s.opener,'shared',s.shared,'person',app.mini(s.other),'vote',app.vote_for(s.who,s.other,s.who),
    'votes',coalesce((select jsonb_agg(jsonb_build_object('who',x.by_id,'name',app.name(x.by_id),'photo',app.face(x.by_id),'act',x.act) order by (x.by_id=s.by_id) desc, x.created_at) from app.swipes x where x.dater=s.who and x.target=s.other and x.act<>'pass' and x.state='out'),'[]'::jsonb)) $$;

create or replace function app.picks() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(app.side_json(s)||jsonb_build_object('web',app.web(s.who,s.other)) order by (s.state='hold'), exists (select 1 from app.feed f where f.id=app.live_vote(s.who,s.other) and f.state='called') desc, m.created_at desc),'[]')
  from app.sides s join app.matches m on m.id=s.match_id where s.who=app.me() and s.state in ('new','hold') and m.ended_at is null and app.seen(s.other) $$;

-- vouching is now called putting in a good word. it works the same: a real link, and the person's own yes.
create or replace function app.vouch_for(p_subject uuid, p_rel text, p_line text, p_years text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); d record;
begin
  perform app.limit_rate(v,'vouch',20,interval '1 day');
  if app.linked(v,p_subject) is null or app.blocked(v,p_subject) then perform app.oops('You can only put in a good word for people you really know'); end if;
  if coalesce(trim(p_rel),'')='' then perform app.oops('Say how you know them'); end if;
  if coalesce(trim(p_line),'')='' then perform app.oops('Write one line first'); end if;
  insert into app.vouches(subject,by_id,rel,years,line) values (p_subject,v,p_rel,nullif(p_years,''),left(trim(p_line),110))
    on conflict (subject,by_id) do update set rel=excluded.rel, years=excluded.years, line=excluded.line, state='waiting', created_at=now();
  update app.vouch_asks set state='done' where by_id=v and subject=p_subject;
  perform app.ping(p_subject,'vouch',''); perform app.push(p_subject,app.name(v)||' put in a good word for you','Have a look before it shows.','/vouches');
  return jsonb_build_object('ok',true);
end $$;

create or replace function app.answer_vouch(p_id uuid, p_yes boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); o app.vouches; c record;
begin
  update app.vouches set state=case when p_yes then 'ok' else 'no' end where id=p_id and subject=v returning * into o;
  if o.id is null then perform app.oops('That good word is gone'); end if;
  if p_yes then
    if app.in_crew(v,o.by_id) then perform app.say(v,o.by_id,'vch',o.line,v,null,jsonb_build_object('rel',o.rel,'years',o.years)); end if;
    -- a friend who was asked about them hears back through the crew that asked
    for c in select dater from app.vouch_asks a where by_id=o.by_id and subject=v and state='done' and app.in_crew(a.dater,o.by_id) loop
      perform app.say(c.dater,o.by_id,'vch',o.line,v,null,jsonb_build_object('rel',o.rel,'years',o.years)); end loop;
    delete from app.vouch_asks where by_id=o.by_id and subject=v and state='done';
  end if;
  return jsonb_build_object('ok',true);
end $$;

create or replace function app.ask_vouch(p_by uuid, p_subject uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  perform app.limit_rate(v,'askv',20,interval '1 day');
  if p_subject=v then if not app.in_crew(v,p_by) then perform app.oops('Ask someone on your crew'); end if;
  elsif not app.in_crew(v,p_by) or app.linked(p_by,p_subject) is null then perform app.oops('They don’t know each other well enough'); end if;
  insert into app.vouch_asks(dater,by_id,subject) values (v,p_by,p_subject) on conflict (dater,by_id,subject) do update set state='open', created_at=now();
  perform app.ping(p_by,'askv',''); perform app.push(p_by,app.name(v)||'’s crew',case when p_subject=v then 'Got a good word for '||app.name(v)||'?' else 'Got a good word for '||app.name(p_subject)||'?' end,'/friends');
  return jsonb_build_object('ok',true);
end $$;

-- close every new function, then open the one a phone may call
revoke execute on all functions in schema app from public;
create function public.vote_call(p_feed bigint, p_yes boolean, p_line text default null) returns jsonb language sql volatile security invoker set search_path='' as $$ select app.vote_call(p_feed => p_feed, p_yes => p_yes, p_line => p_line) $$;
revoke all on function public.vote_call(bigint,boolean,text) from public, anon;
grant execute on function public.vote_call(bigint,boolean,text) to authenticated, service_role;
grant execute on function app.vote_call(bigint,boolean,text) to authenticated;
-- replacing a function forgets this setting, so put it back
alter function app.vote_call(bigint,boolean,text) set jit to off; alter function app.undo_swipe(uuid) set jit to off; alter function app.react(bigint,boolean) set jit to off;
alter function app.hand_date(uuid,uuid) set jit to off; alter function app.deck(uuid) set jit to off; alter function app.picks() set jit to off;
alter function app.vouch_for(uuid,text,text,text) set jit to off; alter function app.answer_vouch(uuid,boolean) set jit to off; alter function app.ask_vouch(uuid,uuid) set jit to off;
alter function app.save_basics(text,date,text,text,text,boolean) set jit to off; alter function app.report(uuid,text,text,uuid) set jit to off;
