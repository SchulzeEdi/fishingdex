-- PRD-V1-02 · T-21 — Mapa dos meus pontos (RF-6, RNF-4). Roda depois do shim + migrations.
-- A = dono dos pontos (Pro), B = outro pescador (Free). Falha = exceção.
-- Capturas públicas sem foto: não mexem no ranking nem disparam notificação dos outros testes.
\set ON_ERROR_STOP 1
\set a '13131313-0000-0000-0000-000000000001'
\set b '13131313-0000-0000-0000-000000000002'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'a', 'a13@test.dev', '{"name":"Ana Pontos","country":"BR"}'),
  (:'b', 'b13@test.dev', '{"name":"Beto Pontos","country":"BR"}');
update public.users set plan = 'pro' where id = :'a';

-- F1 aprovado (a captura marcada nele usa a posição dele); F2 é recusado depois da marcação.
insert into public.fisheries (id, owner_id, name, lat, lng, status) values
  ('13131313-2222-0000-0000-000000000001', :'b', 'Lagoa dos Pontos', -27.5, -48.5, 'approved'),
  ('13131313-2222-0000-0000-000000000002', :'b', 'Lagoa Fechada', -26.0, -49.0, 'approved');

-- Capturas de A
-- a1: posição própria, pública
insert into public.catches (id, user_id, species_id, size_cm, weight_kg, bait, place, lat, lng) values
  ('13131313-aaaa-0000-0000-000000000001', :'a', 'tilapia', 40, 1.5, 'Minhoca', 'Represa', -23.5, -47.3);
-- a2: local privado com posição (o "ponto secreto": só A vê)
insert into public.catches (id, user_id, species_id, size_cm, bait, photo_url, is_private, lat, lng) values
  ('13131313-aaaa-0000-0000-000000000002', :'a', 'traira', 30, 'Camarão', 'https://x/a2.jpg', true, -22.9, -43.2);
-- a3: sem posição, marcada no pesqueiro aprovado F1
insert into public.catches (id, user_id, species_id, size_cm, fishery_id) values
  ('13131313-aaaa-0000-0000-000000000003', :'a', 'tilapia', 35, '13131313-2222-0000-0000-000000000001');
-- a4: sem local nenhum
insert into public.catches (id, user_id, species_id, size_cm) values
  ('13131313-aaaa-0000-0000-000000000004', :'a', 'tilapia', 20);
-- a5: marcada em F2, que deixa de ser aprovado
insert into public.catches (id, user_id, species_id, size_cm, fishery_id) values
  ('13131313-aaaa-0000-0000-000000000005', :'a', 'tilapia', 25, '13131313-2222-0000-0000-000000000002');
-- a6: coordenada fora do globo (o mapa recusaria). Desde a T-28 o banco recusa no registro
-- (constraint catches_lat_range, teste 17); o filtro da RPC continua como defesa (ex.: posição
-- antiga de pesqueiro).
do $$ begin
  begin
    insert into public.catches (id, user_id, species_id, size_cm, lat, lng) values
      ('13131313-aaaa-0000-0000-000000000006', '13131313-0000-0000-0000-000000000001', 'tilapia', 22, 120, -47);
    raise exception 'esperava recusa da coordenada fora do globo';
  exception when check_violation then null;
  end;
end $$;
update public.fisheries set status = 'rejected' where id = '13131313-2222-0000-0000-000000000002';

-- Capturas de B: uma privada com posição e uma no pesqueiro F1
insert into public.catches (id, user_id, species_id, size_cm, is_private, lat, lng) values
  ('13131313-bbbb-0000-0000-000000000001', :'b', 'tilapia', 33, true, -25.0, -50.0);
insert into public.catches (id, user_id, species_id, size_cm, fishery_id) values
  ('13131313-bbbb-0000-0000-000000000002', :'b', 'pacu', 45, '13131313-2222-0000-0000-000000000001');

-- ===================== CA-1: A recebe só as próprias com local =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'a')::text, true);
do $$
declare
  r record;
begin
  assert (select array_agg(catch_id::text order by catch_id) from public.my_catch_points())
    = array['13131313-aaaa-0000-0000-000000000001', '13131313-aaaa-0000-0000-000000000002',
            '13131313-aaaa-0000-0000-000000000003'],
    'CA-1: só as capturas de A com local (posição própria ou pesqueiro aprovado)';

  -- posição própria, com espécie, isca, tamanho, peso, data e lugar
  select * into r from public.my_catch_points() where catch_id = '13131313-aaaa-0000-0000-000000000001';
  assert r.lat = -23.5 and r.lng = -47.3, 'CA-1: posição gravada na captura';
  assert r.species_id = 'tilapia' and r.bait = 'Minhoca' and r.size_cm = 40 and r.weight_kg = 1.5,
    'CA-1: espécie, isca, tamanho e peso';
  assert r.caught_at is not null and r.place = 'Represa' and r.is_private = false, 'CA-1: data e lugar';

  -- inclusive a de local privado (com a posição exata e a foto, só para o dono)
  select * into r from public.my_catch_points() where catch_id = '13131313-aaaa-0000-0000-000000000002';
  assert r.is_private and r.lat = -22.9 and r.lng = -43.2, 'CA-1: privada aparece para o dono';
  assert r.bait = 'Camarão' and r.photo_url = 'https://x/a2.jpg' and r.weight_kg is null,
    'CA-1: dados da privada';

  -- sem posição própria: usa a do pesqueiro aprovado
  select * into r from public.my_catch_points() where catch_id = '13131313-aaaa-0000-0000-000000000003';
  assert r.lat = -27.5 and r.lng = -48.5 and r.fishery_name = 'Lagoa dos Pontos',
    'CA-1: posição do pesqueiro aprovado';

  -- sem local, pesqueiro que deixou de ser aprovado e coordenada inválida ficam fora
  assert not exists (
    select 1 from public.my_catch_points()
    where catch_id in ('13131313-aaaa-0000-0000-000000000004', '13131313-aaaa-0000-0000-000000000005',
                       '13131313-aaaa-0000-0000-000000000006')
  ), 'CA-1: sem local válido não vira ponto';

  -- CA-2: nada de B para A (nem a privada, nem a do pesqueiro que os dois usam)
  assert not exists (select 1 from public.my_catch_points() where catch_id::text like '13131313-bbbb-%'),
    'CA-2: A não recebe pontos de B';
end $$;
commit;

-- ===================== CA-2: isolamento A ≠ B =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'b')::text, true);
do $$ begin
  assert (select array_agg(catch_id::text order by catch_id) from public.my_catch_points())
    = array['13131313-bbbb-0000-0000-000000000001', '13131313-bbbb-0000-0000-000000000002'],
    'CA-2: B recebe só os próprios pontos (o plano não muda o que a RPC devolve)';
  assert not exists (select 1 from public.my_catch_points() where catch_id::text like '13131313-aaaa-%'),
    'CA-2: B nunca recebe pontos de A';
  assert not exists (select 1 from public.my_catch_points() where lat = -22.9 and lng = -43.2),
    'CA-2: o ponto secreto de A não vaza para B';
  -- nem pela tabela (RLS de catches)
  assert not exists (select 1 from public.catches where user_id = '13131313-0000-0000-0000-000000000001'),
    'CA-2: B não lê as capturas de A';
end $$;
commit;

-- Logado sem usuário no token: nenhum ponto
begin;
set local role authenticated;
select set_config('request.jwt.claims', '', true);
do $$ begin
  assert (select count(*) from public.my_catch_points()) = 0, 'CA-2: sem usuário, sem pontos';
end $$;
commit;

-- Sem login (anon) a RPC nem executa
begin;
set local role anon;
do $$ begin
  begin
    perform public.my_catch_points();
    raise exception 'CA-2: anon não chama my_catch_points';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

\echo 'OK: mapa dos meus pontos'
