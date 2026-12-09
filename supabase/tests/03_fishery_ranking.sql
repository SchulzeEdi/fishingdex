-- Testes do ranking por pesqueiro e da denúncia (CHG-007). Roda depois do shim + migrations.
-- D = dono, P = pescador Pro, F = pescador Free, A = admin.
\set ON_ERROR_STOP 1
\set d '77777777-7777-7777-7777-777777777777'
\set p '88888888-8888-8888-8888-888888888888'
\set f '99999999-9999-9999-9999-999999999999'
\set a 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'d', 'd@test.dev', '{"name":"Dona Lagoa","country":"BR"}'),
  (:'p', 'p2@test.dev', '{"name":"Pro","country":"BR"}'),
  (:'f', 'f2@test.dev', '{"name":"Free","country":"BR"}'),
  (:'a', 'a2@test.dev', '{"name":"Admin2","country":"BR"}');
update public.users set plan = 'pro' where id = :'p';
insert into public.admins (user_id) values (:'a') on conflict do nothing;

-- Pesqueiro aprovado (Básico) e um em análise, criados direto pelo servidor
insert into public.fisheries (id, owner_id, name, lat, lng, status) values
  ('f1f1f1f1-0000-0000-0000-000000000001', :'d', 'Lagoa do Ranking', -27.0, -49.0, 'approved'),
  ('f1f1f1f1-0000-0000-0000-000000000002', :'d', 'Pendente', -27.0, -49.0, 'pending');

-- ===================== P (Pro) registra no pesqueiro =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'p')::text, true);
insert into public.catches (species_id, size_cm, photo_url, fishery_id)
values ('tilapia', 41, 'https://x/p1.jpg', 'f1f1f1f1-0000-0000-0000-000000000001');
-- privada: a marcação some
insert into public.catches (species_id, size_cm, photo_url, is_private, fishery_id)
values ('tilapia', 45, 'https://x/p2.jpg', true, 'f1f1f1f1-0000-0000-0000-000000000001');
do $$ begin
  assert (select count(*) from public.catches where fishery_id is not null) = 1, 'privada não fica no pesqueiro';
  begin
    insert into public.catches (species_id, size_cm, fishery_id)
    values ('tilapia', 30, 'f1f1f1f1-0000-0000-0000-000000000002');
    raise exception 'esperava fishery_not_found (pendente)';
  exception when others then
    if sqlerrm <> 'fishery_not_found' then raise; end if;
  end;
  -- D-17 (CHG-017): ranking aberto em todo pesqueiro aprovado, também no Básico
  assert (select count(*) from public.get_fishery_ranking('f1f1f1f1-0000-0000-0000-000000000001')) = 1,
    'ranking do Básico aparece para o pescador (sem a privada)';
  -- denúncia
  insert into public.fishery_reports (fishery_id, reason) values ('f1f1f1f1-0000-0000-0000-000000000001', 'golpe');
  begin
    insert into public.fishery_reports (fishery_id, reason) values ('f1f1f1f1-0000-0000-0000-000000000001', 'de novo');
    raise exception 'esperava denúncia única';
  exception when unique_violation then null;
  end;
  begin
    insert into public.fishery_reports (reporter_id, fishery_id, reason)
    values ('99999999-9999-9999-9999-999999999999', 'f1f1f1f1-0000-0000-0000-000000000001', 'em nome de outro');
    raise exception 'esperava violação de RLS';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.fishery_reports;
    raise exception 'não lê denúncias';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

-- ===================== F (Free) registra no pesqueiro =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'f')::text, true);
insert into public.catches (species_id, size_cm, photo_url, fishery_id)
values ('tilapia', 38, 'https://x/f1.jpg', 'f1f1f1f1-0000-0000-0000-000000000001');
commit;

-- ===================== Dono: ranking no Básico e números =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'d')::text, true);
do $$
declare r record;
begin
  -- Free aparece para os outros (CHG-017): o dono vê a do Pro e a do Free
  assert (select count(*) from public.get_fishery_ranking('f1f1f1f1-0000-0000-0000-000000000001')) = 2, 'dono vê Pro + Free';
  select * into r from public.my_fishery_stats('f1f1f1f1-0000-0000-0000-000000000001');
  assert r.catches = 2, 'capturas marcadas (sem a privada)';
end $$;
commit;

-- Vira Parceiro
update public.fisheries set partner_until = now() + interval '1 month'
where id = 'f1f1f1f1-0000-0000-0000-000000000001';

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'f')::text, true);
do $$ begin
  -- o Free se vê no ranking, além do Pro; maior primeiro
  assert (select count(*) from public.get_fishery_ranking('f1f1f1f1-0000-0000-0000-000000000001')) = 2, 'Free vê a própria';
  assert (select size_cm from public.get_fishery_ranking('f1f1f1f1-0000-0000-0000-000000000001') where rank_position = 1) = 41;
end $$;
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'p')::text, true);
do $$ begin
  assert (select count(*) from public.get_fishery_ranking('f1f1f1f1-0000-0000-0000-000000000001')) = 2, 'Pro vê o Free (CHG-017)';
end $$;
commit;

-- ===================== Admin vê as denúncias =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'a')::text, true);
do $$ begin
  assert (select report_count from public.admin_list_fisheries('approved') where name = 'Lagoa do Ranking') = 1, 'contagem de denúncias';
  assert (select name from public.admin_list_fisheries('approved') limit 1) = 'Lagoa do Ranking', 'denunciado no topo';
end $$;
commit;

-- ===================== anon =====================
begin;
set local role anon;
do $$ begin
  begin
    perform * from public.get_fishery_ranking('f1f1f1f1-0000-0000-0000-000000000001');
    raise exception 'anon não vê o ranking do pesqueiro';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.fishery_reports (fishery_id, reason) values ('f1f1f1f1-0000-0000-0000-000000000001', 'x');
    raise exception 'anon não denuncia';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

-- Pesqueiro apagado: capturas continuam, sem a marcação
delete from public.fisheries where id = 'f1f1f1f1-0000-0000-0000-000000000001';
do $$ begin
  assert (select count(*) from public.catches where user_id in ('88888888-8888-8888-8888-888888888888', '99999999-9999-9999-9999-999999999999')) = 3;
  assert (select count(*) from public.catches where fishery_id is not null) = 0;
end $$;

\echo 'OK: ranking por pesqueiro e denúncia'
