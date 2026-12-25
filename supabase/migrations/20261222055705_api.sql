-- The whole list of calls a phone can make. Each one is a thin door in `public` to the checked function in `app`.
-- Postgres lets everyone run every new function unless told otherwise. Close that first, then open the list.
revoke execute on all functions in schema app from public;
grant usage on schema app to authenticated;
do $$
declare n text; f record; names text[] := array[
  'home','save_basics','save_about','save_place','save_avatar','save_push','drop_push','delete_me',
  'add_piece','edit_piece','drop_piece','set_profile','go_live','pool','send_pitch','pitches_in',
  'new_invite','peek_invite','join_crew','invite_friend','answer_invite','friends_here','set_member','remove_member','leave_crew','set_dial','hand_date','member',
  'crew_state','older','post','read_chat','share_card','start_call','vote_call','ask_kisses','give_kisses','suggest_edit','answer_edit','react',
  'deck','see_person','swipe','undo_swipe','held_list','held_answer','results',
  'picks','set_pick','matches_list','match_state','send','read_match','unmatch','block_person','unblock','blocked_list','report','share_win','likes','insights','activity',
  'set_plan','home_safe','drop_plan','nudge','ring_ask','ring_answer','ring_here','ring_state',
  'sync_contacts','sync_instagram','disconnect','vouch_for','answer_vouch','ask_vouch','skip_vouch','my_vouches'];
begin
  foreach n in array names loop
    select p.oid, pg_get_function_arguments(p.oid) args, pg_get_function_identity_arguments(p.oid) ident,
      (select coalesce(string_agg(format('%I => %I',a,a),', '),'') from unnest(p.proargnames[1:p.pronargs]) a) pass, p.provolatile v
      into strict f from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='app' and p.proname=n;
    execute format('create function public.%I(%s) returns jsonb language sql %s security invoker set search_path='''' as $f$ select app.%I(%s) $f$', n, f.args, case f.v when 'v' then 'volatile' else 'stable' end, n, f.pass);
    execute format('revoke all on function public.%I(%s) from public, anon', n, f.ident);
    execute format('grant execute on function public.%I(%s) to authenticated, service_role', n, f.ident);
    execute format('grant execute on function app.%I(%s) to authenticated', n, f.ident);
    -- compiling these small nested queries costs seconds on a young database and never pays off
    execute format('alter function app.%I(%s) set jit to off', n, f.ident);
  end loop;
end $$;

-- photos: a private bucket, one folder per person
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('photos','photos',false,8388608,array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
grant execute on function app.can_see(text), app.can_hear(text) to authenticated;
create policy "add my own photos" on storage.objects for insert to authenticated with check (bucket_id='photos' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "see photos I may see" on storage.objects for select to authenticated using (bucket_id='photos' and app.can_see(name));
create policy "remove my own photos" on storage.objects for delete to authenticated using (bucket_id='photos' and (storage.foldername(name))[1]=(select auth.uid())::text);

-- live updates: each person can listen to their own channel, and to a call they're on
create policy "listen to my own channel" on realtime.messages for select to authenticated using (app.can_hear((select realtime.topic())));
create policy "talk in my call" on realtime.messages for insert to authenticated with check ((select realtime.topic()) like 'call:%' and app.can_hear((select realtime.topic())));

-- the clock and outgoing pushes, where the server has them
do $$ begin
  if exists (select 1 from pg_available_extensions where name='pg_net') then create extension if not exists pg_net; end if;
  if exists (select 1 from pg_available_extensions where name='pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('vouch-clock','* * * * *','select app.tick()');
  end if;
end $$;
