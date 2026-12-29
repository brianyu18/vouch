-- Blocking someone in the same crew. block_person already ends any crew two people share directly: a dater who blocks a friend
-- takes them off the crew, and a friend who blocks the dater leaves. Two friends on the same dater's crew both stay, since only
-- the dater decides who is on it. They stop seeing each other there: the chat did that already, and this closes what was left.

/* ---------- the functions from the earlier migrations, with only the check for a block added ---------- */
-- no notification carries a blocked friend's words or swipes
create or replace function app.post(p_dater uuid, p_body text, p_sticker boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me(); m app.crew;
begin
  perform app.need_crew(p_dater,v); perform app.limit_rate(v,'post',40,interval '1 minute');
  if coalesce(trim(p_body),'')='' then perform app.oops('Write something first'); end if;
  if char_length(p_body)>600 or (p_sticker and char_length(p_body)>20) then perform app.oops('That’s too long'); end if;
  perform app.say(p_dater,v,case when p_sticker then 'stk' else 'msg' end,trim(p_body));
  perform app.push(u, app.name(p_dater)||'’s crew', app.name(v)||': '||left(trim(p_body),120), case when u=p_dater then '/crew' else '/crew/'||p_dater end,'chat')
    from (select p_dater u union select swiper from app.swipers(p_dater)) x where u<>v and not app.blocked(u,v);
  return jsonb_build_object('ok',true);
end $$;
create or replace function app.announce(p_d uuid, p_by uuid, p_t uuid, p_act text, p_piece uuid) returns bigint language plpgsql security definer set search_path='' as $$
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
    from (select p_d u union all select swiper from app.swipers(p_d)) x where u<>p_by and u<>p_t and not app.blocked(u,p_by);
  return f;
end $$;
-- and nothing hidden is counted as unread
create or replace function app.unread(p_d uuid, p_u uuid) returns int language sql stable security definer set search_path='' as $$
  select count(*)::int from app.feed f where f.dater=p_d and not f.gone and f.who is distinct from p_u and f.kind not in ('sys','plan') and (f.who is null or not app.blocked(p_u,f.who))
    and f.id>(case when p_u=p_d then (select feed_read from app.profiles where id=p_d) else (select feed_read from app.crew where dater=p_d and swiper=p_u) end) $$;
-- who swiped, on a profile and on a shared one
create or replace function app.person(p_d uuid, p_t uuid, p_u uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',t.id,'name',t.first_name,'age',app.age(t.birthdate),'job',t.job,'goal',t.goal,'habits',jsonb_build_object('Smoking',t.smoking,'Drinking',t.drinking,'Drugs',t.drugs),
    'miles',(select app.miles_between(d,t) from app.profiles d where d.id=p_d),
    'pieces',coalesce((select jsonb_agg(app.piece_json(q) order by q.pos) from app.pieces q where q.owner=t.id and q.pos is not null and q.gone_at is null),'[]'::jsonb),
    'web',app.web(p_d,t.id),
    'i_know',p_u<>p_d and app.linked(p_u,t.id) is not null and not exists (select 1 from app.vouches where subject=t.id and by_id=p_u),
    'asked',exists (select 1 from app.vouch_asks where dater=p_d and subject=t.id and state='open'),
    -- the dater's own swipes stay private unless they were made in the open
    'votes',coalesce((select jsonb_agg(jsonb_build_object('who',s.by_id,'name',app.name(s.by_id),'act',s.act) order by s.created_at) from app.swipes s
      where s.dater=p_d and s.target=t.id and s.act<>'pass' and s.state='out' and (s.by_id<>p_d or p_u=p_d or s.shown) and not app.blocked(p_u,s.by_id)),'[]'::jsonb),
    'mine',(select act from app.swipes where dater=p_d and target=t.id and by_id=p_u and state<>'pulled'),
    'vote',app.vote_for(p_d,t.id,p_u),
    'matched',p_u=p_d and exists (select 1 from app.matches where a=least(p_d,t.id) and b=greatest(p_d,t.id) and ended_at is null))
  from app.profiles t where t.id=p_t $$;
create or replace function app.feed_json(f app.feed, p_u uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare j jsonb := jsonb_build_object('id',f.id,'kind',f.kind,'who',f.who,'at',f.created_at,'body',f.body,'state',f.state,'data',f.data); v jsonb; p app.plans; q app.pieces;
begin
  if f.target is not null then j := j||jsonb_build_object('target',app.mini(f.target)); end if;
  if f.kind='ev' then
    j := j||jsonb_build_object('on',app.on_what(f.piece),'back',exists(select 1 from app.swipes where dater=f.dater and target=f.target and by_id=f.who and state in ('pulled','dumped')));
  elsif f.kind='card' then
    j := j||jsonb_build_object('vote',app.vote_for(f.dater,f.target,p_u),'mine',(select act from app.swipes where dater=f.dater and target=f.target and by_id=p_u and state<>'pulled'),
      'matched',p_u=f.dater and exists(select 1 from app.matches where a=least(f.dater,f.target) and b=greatest(f.dater,f.target)),
      'votes',coalesce((select jsonb_agg(jsonb_build_object('who',by_id,'act',act) order by created_at) from app.swipes where dater=f.dater and target=f.target and act<>'pass' and state='out' and (by_id<>f.dater or p_u=f.dater or shown) and not app.blocked(p_u,by_id)),'[]'::jsonb));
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
-- an invite sent before the block can't bring them back
create or replace function app.answer_invite(p_dater uuid, p_yes boolean, p_rel text default null, p_years text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare v uuid := app.me();
begin
  if not exists (select 1 from app.crew where dater=p_dater and swiper=v and state='invited') or p_yes and app.blocked(p_dater,v) then perform app.oops('That invite isn’t open any more'); end if;
  if p_yes then perform app.seat(p_dater,v,false,p_rel,p_years); else update app.crew set state='declined' where dater=p_dater and swiper=v; end if;
  perform app.ping(p_dater,'crew',p_dater::text);
  return jsonb_build_object('ok',true);
end $$;

revoke execute on all functions in schema app from public;
-- replacing a function forgets this setting, so put it back
alter function app.post(uuid,text,boolean) set jit to off; alter function app.answer_invite(uuid,boolean,text,text) set jit to off;
