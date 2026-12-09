-- Testes de perfil público, seguir, bloquear e moderação (CHG-011). Roda depois do shim + migrations.
-- A = admin, P = pescador Pro, Q = outro Pro, F = Free.
\set ON_ERROR_STOP 1
\set a 'a6a6a6a6-0000-0000-0000-000000000001'
\set p 'a6a6a6a6-0000-0000-0000-000000000002'
\set q 'a6a6a6a6-0000-0000-0000-000000000003'
\set f 'a6a6a6a6-0000-0000-0000-000000000004'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'a', 'admin6@test.dev', '{"name":"Admin6","country":"BR"}'),
  (:'p', 'p6@test.dev', '{"name":"Pro6","country":"BR"}'),
  (:'q', 'q6@test.dev', '{"name":"Quinto","country":"BR"}'),
  (:'f', 'f6@test.dev', '{"name":"Free6","country":"BR"}');
update public.users set plan = 'pro' where id in (:'p', :'q');
insert into public.admins (user_id) values (:'a') on conflict do nothing;

insert into public.catches (id, user_id, species_id, size_cm, photo_url) values
  ('a6a6a6a6-1111-0000-0000-000000000001', :'p', 'tilapia', 40, 'https://x/p.jpg'),
  ('a6a6a6a6-1111-0000-0000-000000000002', :'q', 'tilapia', 50, 'https://x/q.jpg'),
  ('a6a6a6a6-1111-0000-0000-000000000003', :'f', 'tilapia', 30, 'https://x/f.jpg');

-- ===================== F segue P, bloqueia Q =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'f')::text, true);
do $$ begin
  insert into public.follows (follower_id, followee_id) values (auth.uid(), 'a6a6a6a6-0000-0000-0000-000000000002');
  -- perfil público de P aparece com contadores (qualquer plano aparece, CHG-017)
  assert (select followers from public.get_public_profile('a6a6a6a6-0000-0000-0000-000000000002')) = 1;
  assert (select i_follow from public.get_public_profile('a6a6a6a6-0000-0000-0000-000000000002'));
  assert (select is_me from public.get_public_profile(auth.uid())), 'o próprio perfil sempre aparece';

  -- feed "Seguindo": P e a própria; comunidade: P, Q e a própria
  assert (select count(*) from public.get_feed(50, null, true) where user_id in ('a6a6a6a6-0000-0000-0000-000000000002', 'a6a6a6a6-0000-0000-0000-000000000003', 'a6a6a6a6-0000-0000-0000-000000000004')) = 2, 'seguindo = P + eu';
  assert (select count(*) from public.get_feed(50, null, false) where user_id in ('a6a6a6a6-0000-0000-0000-000000000002', 'a6a6a6a6-0000-0000-0000-000000000003', 'a6a6a6a6-0000-0000-0000-000000000004')) = 3, 'comunidade = P, Q, eu';
  assert (select count(*) from public.get_feed(50, null, false, 'a6a6a6a6-0000-0000-0000-000000000003')) = 1,
    'capturas de Q no perfil';

  -- bloqueio: Q some do feed, do ranking e das capturas do perfil
  insert into public.user_blocks (blocked_id) values ('a6a6a6a6-0000-0000-0000-000000000003');
  assert (select count(*) from public.get_feed(50, null, false) where user_id in ('a6a6a6a6-0000-0000-0000-000000000002', 'a6a6a6a6-0000-0000-0000-000000000003', 'a6a6a6a6-0000-0000-0000-000000000004')) = 2, 'Q bloqueado sai do feed';
  assert not exists (select 1 from public.get_ranking() where user_id = 'a6a6a6a6-0000-0000-0000-000000000003'),
    'Q bloqueado sai do ranking';
  assert (select count(*) from public.get_feed(50, null, false, 'a6a6a6a6-0000-0000-0000-000000000003')) = 0;
  assert (select i_blocked from public.get_public_profile('a6a6a6a6-0000-0000-0000-000000000003')),
    'perfil de quem eu bloqueei continua acessível (para desbloquear)';

  begin
    insert into public.user_blocks (blocker_id, blocked_id)
    values ('a6a6a6a6-0000-0000-0000-000000000002', 'a6a6a6a6-0000-0000-0000-000000000003');
    raise exception 'esperava RLS (bloquear em nome de outro)';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.admin_list_reported_catches();
    raise exception 'esperava forbidden';
  exception when others then
    if sqlerrm <> 'forbidden' then raise; end if;
  end;

  -- denuncia a captura de P
  insert into public.reports (catch_id, reason) values ('a6a6a6a6-1111-0000-0000-000000000001', 'foto imprópria');
end $$;
commit;

-- ===================== Q: quem bloqueou não aparece para o bloqueado =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'q')::text, true);
do $$ begin
  assert not exists (select 1 from public.get_feed(50, null, false) where user_id = 'a6a6a6a6-0000-0000-0000-000000000004'),
    'F bloqueou Q: as capturas de F não aparecem para Q';
  assert (select count(*) from public.user_blocks) = 0, 'Q não vê os bloqueios de F';
end $$;
commit;

-- ===================== Admin modera =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'a')::text, true);
do $$ begin
  assert (select report_count from public.admin_list_reported_catches()
          where catch_id = 'a6a6a6a6-1111-0000-0000-000000000001') = 1;
  -- liberar a denúncia
  perform public.admin_dismiss_catch_reports('a6a6a6a6-1111-0000-0000-000000000001');
  assert not exists (select 1 from public.admin_list_reported_catches() where catch_id = 'a6a6a6a6-1111-0000-0000-000000000001');

  -- banir Q: some do feed de todos e não registra mais
  perform public.admin_set_user_banned('a6a6a6a6-0000-0000-0000-000000000003', true);
  assert not exists (select 1 from public.get_feed(50, null, false) where user_id = 'a6a6a6a6-0000-0000-0000-000000000003');
  assert not exists (select 1 from public.get_public_profile('a6a6a6a6-0000-0000-0000-000000000003'));
  begin
    perform public.admin_set_user_banned(auth.uid(), true);
    raise exception 'esperava forbidden (banir a si mesmo)';
  exception when others then
    if sqlerrm <> 'forbidden' then raise; end if;
  end;

  -- apagar a captura de P devolve a URL da foto
  assert public.admin_delete_catch('a6a6a6a6-1111-0000-0000-000000000001') = 'https://x/p.jpg';
end $$;
commit;

-- Banido não registra captura
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'q')::text, true);
do $$ begin
  begin
    insert into public.catches (species_id, size_cm) values ('tilapia', 20);
    raise exception 'esperava banned';
  exception when others then
    if sqlerrm <> 'banned' then raise; end if;
  end;
end $$;
commit;

-- anon
begin;
set local role anon;
do $$ begin
  begin
    perform * from public.get_public_profile('a6a6a6a6-0000-0000-0000-000000000002');
    raise exception 'anon não vê perfil';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.user_blocks;
    raise exception 'anon não vê bloqueios';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

\echo 'OK: social e moderação'
