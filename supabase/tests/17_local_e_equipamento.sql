-- T-28 — Localização e equipamento opcionais na captura (PRD-V1-02 RF-5, RF-6, RNF-4).
-- Roda depois do shim + migrations. D = dono (Pro), O = outro pescador (Free). Falha = exceção.
--   CA-3: o dono grava e edita lat/lng/vara/molinete/linha; outro não; limites de tamanho;
--         lat/lng válidos; remover o ponto apaga a geom.
--   CA-4: lat/lng/geom (e o equipamento) nunca saem para outro usuário: nenhuma RPC que devolve
--         captura de outra pessoa tem essas colunas, nem devolve esses valores; o mapa dos meus
--         pontos mostra as capturas com posição, inclusive privadas, só para o dono.
\set ON_ERROR_STOP 1
\set d '17171717-0000-0000-0000-000000000001'
\set o '17171717-0000-0000-0000-000000000002'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'d', 'd17@test.dev', '{"name":"Dono Ponto","country":"BR"}'),
  (:'o', 'o17@test.dev', '{"name":"Outro Ponto","country":"BR"}');
update public.users set plan = 'pro' where id = :'d';

insert into public.fisheries (id, owner_id, name, lat, lng, status) values
  ('17171717-2222-0000-0000-000000000001', :'o', 'Lagoa do Teste 17', -27.0, -49.0, 'approved');

-- c1: pública, com foto, marcada no pesqueiro (entra no feed e nos dois rankings), sem ponto ainda.
-- c2: local privado, com foto, ponto e equipamento gravados no registro (só no feed, sem local).
-- c3: local privado, sem pesqueiro e sem ponto (vai ganhar e perder o ponto na edição).
insert into public.catches (id, user_id, species_id, size_cm, photo_url, fishery_id) values
  ('17171717-1111-0000-0000-000000000001', :'d', 'pirarucu', 290, 'https://x/d17-1.jpg',
   '17171717-2222-0000-0000-000000000001');
insert into public.catches (id, user_id, species_id, size_cm, photo_url, is_private, lat, lng, rod, reel, line) values
  ('17171717-1111-0000-0000-000000000002', :'d', 'pirarucu', 280, 'https://x/d17-2.jpg', true,
   -22.111111, -43.222222, 'VaraSecreta17', 'MolineteSecreto17', 'LinhaSecreta17');
insert into public.catches (id, user_id, species_id, size_cm, is_private) values
  ('17171717-1111-0000-0000-000000000003', :'d', 'tilapia', 30, true);

do $$ begin
  assert (select geom is not null from public.catches where id = '17171717-1111-0000-0000-000000000002'),
    'CA-3: o registro com ponto preenche a geom';
end $$;

-- ===================== CA-3: o dono edita local e equipamento =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'d')::text, true);
do $$
declare
  r record;
begin
  update public.catches
  set lat = -23.987654, lng = -46.123456,
      rod = 'Vara 1,80 m 10-20 lb', reel = 'Molinete 2500', line = 'Multifilamento 0,23 mm'
  where id = '17171717-1111-0000-0000-000000000001';
  select lat, lng, rod, reel, line, fishery_id,
         extensions.st_y(geom) as gy, extensions.st_x(geom) as gx
  into r from public.catches where id = '17171717-1111-0000-0000-000000000001';
  assert r.lat = -23.987654 and r.lng = -46.123456, 'CA-3: dono grava o ponto na edição';
  assert r.gy = -23.987654 and r.gx = -46.123456, 'CA-3: geom acompanha lat/lng';
  assert r.rod = 'Vara 1,80 m 10-20 lb' and r.reel = 'Molinete 2500' and r.line = 'Multifilamento 0,23 mm',
    'CA-3: dono grava vara, molinete e linha';
  assert r.fishery_id = '17171717-2222-0000-0000-000000000001', 'CA-3: a marcação do pesqueiro fica';

  -- limite de tamanho: 60 caracteres passa, 61 não (vara, molinete e linha)
  update public.catches set rod = repeat('v', 60), reel = repeat('m', 60), line = repeat('l', 60)
  where id = '17171717-1111-0000-0000-000000000003';
  begin
    update public.catches set rod = repeat('v', 61) where id = '17171717-1111-0000-0000-000000000003';
    raise exception 'CA-3: esperava recusa da vara com 61 caracteres';
  exception when check_violation then null;
  end;
  begin
    update public.catches set reel = repeat('m', 61) where id = '17171717-1111-0000-0000-000000000003';
    raise exception 'CA-3: esperava recusa do molinete com 61 caracteres';
  exception when check_violation then null;
  end;
  begin
    update public.catches set line = repeat('l', 61) where id = '17171717-1111-0000-0000-000000000003';
    raise exception 'CA-3: esperava recusa da linha com 61 caracteres';
  exception when check_violation then null;
  end;

  -- lat/lng válidos: dentro do globo, número de verdade e os dois juntos
  begin
    update public.catches set lat = 90.5, lng = 0 where id = '17171717-1111-0000-0000-000000000003';
    raise exception 'CA-3: esperava recusa de lat fora do globo';
  exception when check_violation then null;
  end;
  begin
    update public.catches set lat = 0, lng = -180.5 where id = '17171717-1111-0000-0000-000000000003';
    raise exception 'CA-3: esperava recusa de lng fora do globo';
  exception when check_violation then null;
  end;
  begin
    update public.catches set lat = 'NaN', lng = 0 where id = '17171717-1111-0000-0000-000000000003';
    raise exception 'CA-3: esperava recusa de lat NaN';
  exception when check_violation then null;
  end;
  begin
    update public.catches set lat = 0, lng = 'Infinity' where id = '17171717-1111-0000-0000-000000000003';
    raise exception 'CA-3: esperava recusa de lng infinito';
  exception when check_violation then null;
  end;
  begin
    update public.catches set lat = -10, lng = null where id = '17171717-1111-0000-0000-000000000003';
    raise exception 'CA-3: esperava recusa de lat sem lng';
  exception when check_violation then null;
  end;

  -- a geom é sempre do servidor (derivada de lat/lng)
  begin
    update public.catches set geom = null where id = '17171717-1111-0000-0000-000000000001';
    raise exception 'CA-3: esperava sem permissão em geom';
  exception when insufficient_privilege then null;
  end;

  -- ponto na captura privada (o "ponto secreto") e depois removido: a geom vai junto
  update public.catches set lat = -20.5, lng = -44.5 where id = '17171717-1111-0000-0000-000000000003';
  assert (select geom is not null from public.catches where id = '17171717-1111-0000-0000-000000000003'),
    'CA-3: privada também guarda o ponto (só o dono vê)';
  assert exists (select 1 from public.my_catch_points() p
                 where p.catch_id = '17171717-1111-0000-0000-000000000003' and p.lat = -20.5 and p.is_private),
    'CA-4: a privada com ponto aparece no mapa do dono';
  update public.catches set lat = null, lng = null where id = '17171717-1111-0000-0000-000000000003';
  select lat, lng, geom into r from public.catches where id = '17171717-1111-0000-0000-000000000003';
  assert r.lat is null and r.lng is null and r.geom is null, 'CA-3: remover o ponto apaga lat, lng e geom';
  assert not exists (select 1 from public.my_catch_points() p
                     where p.catch_id = '17171717-1111-0000-0000-000000000003'),
    'CA-4: sem ponto (e sem pesqueiro) a captura sai do mapa';

  -- apagar o equipamento
  update public.catches set rod = null, reel = null, line = null
  where id = '17171717-1111-0000-0000-000000000003';
  assert (select rod is null and reel is null and line is null from public.catches
          where id = '17171717-1111-0000-0000-000000000003'), 'CA-3: dono apaga o equipamento';
end $$;
commit;

-- O registro (insert) também respeita os limites
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'d')::text, true);
do $$ begin
  begin
    insert into public.catches (species_id, size_cm, rod) values ('tilapia', 20, repeat('v', 61));
    raise exception 'CA-3: esperava recusa do registro com vara de 61 caracteres';
  exception when check_violation then null;
  end;
  begin
    insert into public.catches (species_id, size_cm, lat, lng) values ('tilapia', 20, 91, 0);
    raise exception 'CA-3: esperava recusa do registro com lat fora do globo';
  exception when check_violation then null;
  end;
  begin
    insert into public.catches (species_id, size_cm, lng) values ('tilapia', 20, -47);
    raise exception 'CA-3: esperava recusa do registro com lng sem lat';
  exception when check_violation then null;
  end;
end $$;
commit;

-- ===================== CA-3: outro pescador não edita =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'o')::text, true);
do $$ begin
  -- RLS: a captura do dono nem é encontrada (0 linhas), nem pela leitura direta
  update public.catches set lat = 0, lng = 0, rod = 'invasor', reel = 'invasor', line = 'invasor'
  where id = '17171717-1111-0000-0000-000000000001';
  assert not exists (select 1 from public.catches where user_id = '17171717-0000-0000-0000-000000000001'),
    'CA-4: O não lê as capturas (nem lat/lng) do dono';
end $$;
commit;

do $$ begin
  assert (select lat = -23.987654 and lng = -46.123456 and rod = 'Vara 1,80 m 10-20 lb'
          from public.catches where id = '17171717-1111-0000-0000-000000000001'),
    'CA-3: a edição de O não mudou nada na captura do dono';
end $$;

-- anon não edita
begin;
set local role anon;
do $$ begin
  begin
    update public.catches set lat = 0, lng = 0;
    raise exception 'CA-3: anon não edita lat/lng';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

-- ===================== CA-4: nenhuma RPC pública expõe o ponto =====================
-- Estrutura: as 5 RPCs que devolvem (ou contam) captura de outra pessoa não têm colunas de
-- posição nem de equipamento — nem nos parâmetros de saída, nem no tipo de retorno.
do $$
declare
  v_names text[] := array['get_feed', 'get_ranking', 'get_fishery_ranking', 'get_public_profile',
                          'log_catch_share'];
  v_hidden text[] := array['lat', 'lng', 'geom', 'latitude', 'longitude', 'rod', 'reel', 'line'];
  r record;
begin
  assert (select count(distinct p.proname) from pg_proc p
          join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = any (v_names)) = 5,
    'CA-4: as 5 RPCs existem (o teste não passa em branco)';
  for r in
    select p.proname, coalesce(p.proargnames, '{}') as args, pg_get_function_result(p.oid) as result
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = any (v_names)
  loop
    assert not (r.args && v_hidden), format('CA-4: %s não pode ter colunas de posição/equipamento', r.proname);
    assert r.result !~* '\m(lat|lng|geom|latitude|longitude|rod|reel|line)\M',
      format('CA-4: %s não pode devolver posição/equipamento (%s)', r.proname, r.result);
  end loop;
  assert (select pg_get_function_result(p.oid) from pg_proc p
          join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public' and p.proname = 'log_catch_share') = 'boolean',
    'CA-4: log_catch_share só devolve se contou o toque';
end $$;

-- Valores: O chama cada RPC sobre as capturas do dono e nenhum valor de posição/equipamento volta.
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'o')::text, true);
do $$
declare
  v_secrets text[] := array['23.987654', '46.123456', '22.111111', '43.222222', 'Vara 1,80 m',
                            'Molinete 2500', 'Multifilamento', 'VaraSecreta17', 'MolineteSecreto17',
                            'LinhaSecreta17', '0101000020E6'];
  v_out text;
  s text;
begin
  -- feed (perfil do dono): a pública e a privada aparecem, sem ponto nem equipamento
  select string_agg(to_jsonb(f)::text, ' ') into v_out
  from public.get_feed(50, null, false, '17171717-0000-0000-0000-000000000001') f;
  assert v_out like '%17171717-1111-0000-0000-000000000001%'
     and v_out like '%17171717-1111-0000-0000-000000000002%', 'CA-4: o feed traz as capturas do dono';
  foreach s in array v_secrets loop
    assert v_out not like '%' || s || '%', format('CA-4: get_feed vazou "%s"', s);
  end loop;

  -- ranking geral
  select string_agg(to_jsonb(f)::text, ' ') into v_out
  from public.get_ranking('all', null, 'pirarucu', 100) f;
  assert v_out like '%17171717-1111-0000-0000-000000000001%', 'CA-4: a pública está no ranking geral';
  foreach s in array v_secrets loop
    assert v_out not like '%' || s || '%', format('CA-4: get_ranking vazou "%s"', s);
  end loop;

  -- ranking do pesqueiro
  select string_agg(to_jsonb(f)::text, ' ') into v_out
  from public.get_fishery_ranking('17171717-2222-0000-0000-000000000001', 50, 'all') f;
  assert v_out like '%17171717-1111-0000-0000-000000000001%', 'CA-4: a pública está no ranking do pesqueiro';
  foreach s in array v_secrets loop
    assert v_out not like '%' || s || '%', format('CA-4: get_fishery_ranking vazou "%s"', s);
  end loop;

  -- perfil público
  select string_agg(to_jsonb(f)::text, ' ') into v_out
  from public.get_public_profile('17171717-0000-0000-0000-000000000001') f;
  assert v_out like '%Dono Ponto%', 'CA-4: o perfil público do dono abre';
  foreach s in array v_secrets loop
    assert v_out not like '%' || s || '%', format('CA-4: get_public_profile vazou "%s"', s);
  end loop;

  -- compartilhar a captura do dono só conta o toque
  assert public.log_catch_share('17171717-1111-0000-0000-000000000001') is true,
    'CA-4: O compartilha a captura pública do dono (só um booleano volta)';

  -- o mapa de O não tem nada do dono
  assert not exists (select 1 from public.my_catch_points() where catch_id::text like '17171717-1111-%'),
    'CA-4: o mapa de O não mostra pontos do dono';
end $$;
commit;

-- O dono vê os próprios pontos no mapa, inclusive o da privada (só ele recebe)
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'d')::text, true);
do $$
declare
  r record;
begin
  select * into r from public.my_catch_points() where catch_id = '17171717-1111-0000-0000-000000000001';
  assert r.lat = -23.987654 and r.lng = -46.123456,
    'CA-4: o ponto gravado vale mais que a posição do pesqueiro marcado';
  select * into r from public.my_catch_points() where catch_id = '17171717-1111-0000-0000-000000000002';
  assert r.is_private and r.lat = -22.111111 and r.lng = -43.222222,
    'CA-4: a privada com ponto aparece no mapa do dono';
end $$;
commit;

\echo 'OK: localização e equipamento na captura (T-28)'
