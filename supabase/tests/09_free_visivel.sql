-- Testes da visibilidade aberta (CHG-017 / T-12: PRD-V1-02 RF-1, D-15, D-17). Roda depois do
-- shim + migrations (e dos testes anteriores, por isso filtra pelos próprios usuários).
-- F = autor Free (AR), V = outro usuário Free (BR), P = Pro (BR), K = Free que será banido (AR),
-- L = Free líder do ranking do mês de dourado na Argentina, O = dono de pesqueiro Básico.
-- Cada Free fica com no máximo 3 capturas no mês (vale com ou sem a cota antiga).
\set ON_ERROR_STOP 1
\set f 'd9d9d9d9-0000-0000-0000-000000000001'
\set v 'd9d9d9d9-0000-0000-0000-000000000002'
\set p 'd9d9d9d9-0000-0000-0000-000000000003'
\set k 'd9d9d9d9-0000-0000-0000-000000000004'
\set l 'd9d9d9d9-0000-0000-0000-000000000005'
\set o 'd9d9d9d9-0000-0000-0000-000000000006'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'f', 'f9@test.dev', '{"name":"Fausto","country":"AR"}'),
  (:'v', 'v9@test.dev', '{"name":"Vera","country":"BR"}'),
  (:'p', 'p9@test.dev', '{"name":"Paulo","country":"BR"}'),
  (:'k', 'k9@test.dev', '{"name":"Kleber","country":"AR"}'),
  (:'l', 'l9@test.dev', '{"name":"Lucia","country":"AR"}'),
  (:'o', 'o9@test.dev', '{"name":"Dono9","country":"BR"}');
update public.users set plan = 'pro' where id = :'p';

-- Pesqueiro Básico aprovado (sem Parceiro) e um em análise
insert into public.fisheries (id, owner_id, name, lat, lng, status) values
  ('d9d9d9d9-2222-0000-0000-000000000001', :'o', 'Lagoa Aberta', -27.0, -49.0, 'approved'),
  ('d9d9d9d9-2222-0000-0000-000000000002', :'o', 'Lagoa em Análise', -27.0, -49.0, 'pending');

-- L lidera o ranking do mês de dourado na Argentina (antes de F registrar)
insert into public.catches (id, user_id, species_id, size_cm, photo_url) values
  ('d9d9d9d9-1111-0000-0000-000000000050', :'l', 'dourado', 60, 'https://x/l9.jpg');

-- K registra no pesqueiro e depois é banido; P (Pro) registra no pesqueiro
insert into public.catches (id, user_id, species_id, size_cm, photo_url, fishery_id) values
  ('d9d9d9d9-1111-0000-0000-000000000040', :'k', 'tilapia', 35, 'https://x/k9.jpg', 'd9d9d9d9-2222-0000-0000-000000000001'),
  ('d9d9d9d9-1111-0000-0000-000000000030', :'p', 'robalo', 60, 'https://x/p9.jpg', 'd9d9d9d9-2222-0000-0000-000000000001');
update public.users set banned_at = now() where id = :'k';

-- ===================== F (Free) registra pelo app =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'f')::text, true);
-- válida: com foto, pública, marcada no pesqueiro
insert into public.catches (id, species_id, size_cm, photo_url, place, fishery_id) values
  ('d9d9d9d9-1111-0000-0000-000000000001', 'dourado', 70, 'https://x/f1.jpg', 'Rio Paraná', 'd9d9d9d9-2222-0000-0000-000000000001');
-- local privado: o servidor tira a marcação do pesqueiro
insert into public.catches (id, species_id, size_cm, photo_url, place, is_private, fishery_id) values
  ('d9d9d9d9-1111-0000-0000-000000000002', 'tilapia', 30, 'https://x/f2.jpg', 'Segredo', true, 'd9d9d9d9-2222-0000-0000-000000000001');
-- válida, mas vai receber 3 denúncias
insert into public.catches (id, species_id, size_cm, photo_url, fishery_id) values
  ('d9d9d9d9-1111-0000-0000-000000000003', 'traira', 40, 'https://x/f3.jpg', 'd9d9d9d9-2222-0000-0000-000000000001');
commit;

-- ===================== V (outro usuário, Free) olha =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'v')::text, true);
do $$ begin
  -- CA-1: a captura válida do Free aparece no feed de outro usuário
  assert exists (select 1 from public.get_feed(50) where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001'),
    'CA-1: captura válida do Free aparece no feed de outro usuário';
  assert (select count(*) from public.get_feed(50) where user_id = 'd9d9d9d9-0000-0000-0000-000000000001') = 3,
    'CA-1: o feed traz as 3 capturas do Free (a privada sem o lugar)';
  assert exists (select 1 from public.get_feed(50, null, false, 'd9d9d9d9-0000-0000-0000-000000000003')
                 where catch_id = 'd9d9d9d9-1111-0000-0000-000000000030'),
    'CA-1: o Pro continua aparecendo no feed';

  -- CA-2: ranking geral em todos os recortes (período, país, espécie)
  assert exists (select 1 from public.get_ranking('all') where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001'),
    'CA-2: Free no ranking (sempre)';
  assert exists (select 1 from public.get_ranking('month') where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001'),
    'CA-2: Free no ranking do mês';
  assert exists (select 1 from public.get_ranking('year') where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001'),
    'CA-2: Free no ranking do ano';
  assert exists (select 1 from public.get_ranking('month', 'AR') where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001'),
    'CA-2: Free no recorte do país dele';
  assert not exists (select 1 from public.get_ranking('all', 'BR') where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001'),
    'CA-2: recorte de outro país não traz o Free da Argentina';
  assert (select rank_position from public.get_ranking('month', 'AR', 'dourado')
          where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001') = 1,
    'CA-2: Free lidera o recorte país + espécie (70 cm > 60 cm)';
  assert not exists (select 1 from public.get_ranking('all', null, 'tilapia') where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001'),
    'CA-2: recorte de outra espécie não traz a captura';
  assert (select count(*) from public.get_ranking('all') where user_id = 'd9d9d9d9-0000-0000-0000-000000000001') = 2,
    'CA-2: no ranking geral entram só as 2 públicas com foto do Free';

  -- CA-2 (D-17): ranking do pesqueiro Básico aberto para quem não é dono, admin nem Parceiro
  assert (select count(*) from public.get_fishery_ranking('d9d9d9d9-2222-0000-0000-000000000001')) = 3,
    'CA-2: ranking do pesqueiro Básico = Free (2) + Pro (1)';
  assert (select catch_id from public.get_fishery_ranking('d9d9d9d9-2222-0000-0000-000000000001')
          where rank_position = 1) = 'd9d9d9d9-1111-0000-0000-000000000001',
    'CA-2: a captura do Free (70 cm) lidera o ranking do pesqueiro';
  assert (select count(*) from public.get_fishery_ranking('d9d9d9d9-2222-0000-0000-000000000002')) = 0,
    'CA-2: pesqueiro em análise continua sem ranking';

  -- CA-3: perfil público e lista de capturas do perfil do Free
  assert (select count(*) from public.get_public_profile('d9d9d9d9-0000-0000-0000-000000000001')) = 1,
    'CA-3: perfil público do Free aparece para os outros';
  assert (select plan from public.get_public_profile('d9d9d9d9-0000-0000-0000-000000000001')) = 'free',
    'CA-3: perfil traz o plano Free';
  assert (select catches from public.get_public_profile('d9d9d9d9-0000-0000-0000-000000000001')) = 3,
    'CA-3: perfil conta as 3 capturas';
  assert (select record_cm from public.get_public_profile('d9d9d9d9-0000-0000-0000-000000000001')) = 70,
    'CA-3: recorde = maior pública com foto';
  assert (select is_me from public.get_public_profile('d9d9d9d9-0000-0000-0000-000000000001')) = false,
    'CA-3: perfil de outro não é o meu';
  assert (select count(*) from public.get_feed(50, null, false, 'd9d9d9d9-0000-0000-0000-000000000001')) = 3,
    'CA-3: a lista de capturas do perfil mostra as do Free';

  -- CA-4: local privado continua sem local e sem pesqueiro para os outros
  assert (select place from public.get_feed(50) where catch_id = 'd9d9d9d9-1111-0000-0000-000000000002') is null,
    'CA-4: privada aparece no feed sem o lugar';
  assert (select is_private from public.get_feed(50) where catch_id = 'd9d9d9d9-1111-0000-0000-000000000002'),
    'CA-4: privada marcada como privada';
  assert (select place from public.get_feed(50) where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001') = 'Rio Paraná',
    'CA-4: pública mostra o lugar';
  assert not exists (select 1 from public.get_ranking('all') where catch_id = 'd9d9d9d9-1111-0000-0000-000000000002'),
    'CA-4: privada fora do ranking geral';
  assert not exists (select 1 from public.get_fishery_ranking('d9d9d9d9-2222-0000-0000-000000000001')
                     where catch_id = 'd9d9d9d9-1111-0000-0000-000000000002'),
    'CA-4: privada fora do ranking do pesqueiro';

  -- CA-4: autor banido continua fora de tudo
  assert not exists (select 1 from public.get_feed(50) where user_id = 'd9d9d9d9-0000-0000-0000-000000000004'),
    'CA-4: banido fora do feed';
  assert not exists (select 1 from public.get_ranking('all') where user_id = 'd9d9d9d9-0000-0000-0000-000000000004'),
    'CA-4: banido fora do ranking';
  assert not exists (select 1 from public.get_fishery_ranking('d9d9d9d9-2222-0000-0000-000000000001')
                     where user_id = 'd9d9d9d9-0000-0000-0000-000000000004'),
    'CA-4: banido fora do ranking do pesqueiro';
  assert not exists (select 1 from public.get_public_profile('d9d9d9d9-0000-0000-0000-000000000004')),
    'CA-4: perfil do banido indisponível';

  -- CA-5: as RPCs devolvem o plano do autor (selo Pro)
  assert (select user_plan from public.get_feed(50) where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001') = 'free',
    'CA-5: feed devolve plan free do autor Free';
  assert (select user_plan from public.get_feed(50, null, false, 'd9d9d9d9-0000-0000-0000-000000000003')
          where catch_id = 'd9d9d9d9-1111-0000-0000-000000000030') = 'pro',
    'CA-5: feed devolve plan pro do autor Pro';
  assert (select user_plan from public.get_ranking('all') where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001') = 'free',
    'CA-5: ranking devolve plan free';
  assert (select user_plan from public.get_ranking('all') where catch_id = 'd9d9d9d9-1111-0000-0000-000000000030') = 'pro',
    'CA-5: ranking devolve plan pro';
  assert (select user_plan from public.get_fishery_ranking('d9d9d9d9-2222-0000-0000-000000000001')
          where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001') = 'free',
    'CA-5: ranking do pesqueiro devolve plan free';
  assert (select user_plan from public.get_fishery_ranking('d9d9d9d9-2222-0000-0000-000000000001')
          where catch_id = 'd9d9d9d9-1111-0000-0000-000000000030') = 'pro',
    'CA-5: ranking do pesqueiro devolve plan pro';
end $$;
commit;

-- CA-4: captura com 3 denúncias some para todos (D-13)
insert into public.reports (reporter_id, catch_id, reason) values
  (:'v', 'd9d9d9d9-1111-0000-0000-000000000003', 'tamanho falso'),
  (:'p', 'd9d9d9d9-1111-0000-0000-000000000003', 'tamanho falso'),
  (:'o', 'd9d9d9d9-1111-0000-0000-000000000003', 'tamanho falso');

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'l')::text, true);
do $$ begin
  assert not exists (select 1 from public.get_feed(50) where catch_id = 'd9d9d9d9-1111-0000-0000-000000000003'),
    'CA-4: denunciada (3+) fora do feed';
  assert not exists (select 1 from public.get_ranking('all') where catch_id = 'd9d9d9d9-1111-0000-0000-000000000003'),
    'CA-4: denunciada (3+) fora do ranking';
  assert not exists (select 1 from public.get_fishery_ranking('d9d9d9d9-2222-0000-0000-000000000001')
                     where catch_id = 'd9d9d9d9-1111-0000-0000-000000000003'),
    'CA-4: denunciada (3+) fora do ranking do pesqueiro';
  assert exists (select 1 from public.get_feed(50) where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001'),
    'CA-4: as outras capturas do Free continuam visíveis';
end $$;
commit;

-- CA-4: no banco, a privada ficou sem pesqueiro (nada a vazar)
do $$ begin
  assert (select fishery_id from public.catches where id = 'd9d9d9d9-1111-0000-0000-000000000002') is null,
    'CA-4: captura privada sem pesqueiro';
end $$;

-- CA-5: contrato das colunas — tudo o que os apps 11/16 leem, na mesma ordem, e `user_plan` no fim
-- (o T-18 acrescentou `p_period text default 'all'` no fim do get_fishery_ranking; a chamada
-- antiga sem ele segue igual — ver 14_ranking_pesqueiro_periodo.sql)
do $$ begin
  assert pg_get_function_result('public.get_feed(integer, timestamptz, boolean, uuid)'::regprocedure)
    = 'TABLE(catch_id uuid, user_id uuid, user_name text, user_country text, species_id text, '
      'size_cm real, weight_kg real, photo_url text, caught_at timestamp with time zone, '
      'is_private boolean, place text, bait text, like_count bigint, liked_by_me boolean, user_plan text)',
    'CA-5: colunas do get_feed: ' || pg_get_function_result('public.get_feed(integer, timestamptz, boolean, uuid)'::regprocedure);
  assert pg_get_function_result('public.get_ranking(text, text, text, integer)'::regprocedure)
    = 'TABLE(rank_position bigint, catch_id uuid, user_id uuid, user_name text, user_country text, '
      'species_id text, size_cm real, photo_url text, caught_at timestamp with time zone, user_plan text)',
    'CA-5: colunas do get_ranking: ' || pg_get_function_result('public.get_ranking(text, text, text, integer)'::regprocedure);
  assert pg_get_function_result('public.get_fishery_ranking(uuid, integer, text)'::regprocedure)
    = 'TABLE(rank_position bigint, catch_id uuid, user_id uuid, user_name text, user_country text, '
      'species_id text, size_cm real, photo_url text, caught_at timestamp with time zone, user_plan text)',
    'CA-5: colunas do get_fishery_ranking: ' || pg_get_function_result('public.get_fishery_ranking(uuid, integer, text)'::regprocedure);
  -- mesmos parâmetros (o app chama por nome) e mesmos grants: só usuário logado executa
  assert (select (proargnames)[1:4] from pg_proc
          where oid = 'public.get_feed(integer, timestamptz, boolean, uuid)'::regprocedure)
    = array['p_limit', 'p_before', 'p_following', 'p_author'], 'CA-5: parâmetros do get_feed';
  assert (select (proargnames)[1:4] from pg_proc
          where oid = 'public.get_ranking(text, text, text, integer)'::regprocedure)
    = array['p_period', 'p_country', 'p_species', 'p_limit'], 'CA-5: parâmetros do get_ranking';
  assert (select (proargnames)[1:2] from pg_proc
          where oid = 'public.get_fishery_ranking(uuid, integer, text)'::regprocedure)
    = array['p_id', 'p_limit'], 'CA-5: parâmetros do get_fishery_ranking';
  assert has_function_privilege('authenticated', 'public.get_feed(integer, timestamptz, boolean, uuid)', 'execute'),
    'CA-5: logado executa get_feed';
  assert has_function_privilege('authenticated', 'public.get_ranking(text, text, text, integer)', 'execute'),
    'CA-5: logado executa get_ranking';
  assert has_function_privilege('authenticated', 'public.get_fishery_ranking(uuid, integer, text)', 'execute'),
    'CA-5: logado executa get_fishery_ranking';
  assert has_function_privilege('authenticated', 'public.get_public_profile(uuid)', 'execute'),
    'CA-5: logado executa get_public_profile';
  assert not has_function_privilege('anon', 'public.get_feed(integer, timestamptz, boolean, uuid)', 'execute'),
    'CA-5: anon não executa get_feed';
  assert not has_function_privilege('anon', 'public.get_ranking(text, text, text, integer)', 'execute'),
    'CA-5: anon não executa get_ranking';
  assert not has_function_privilege('anon', 'public.get_fishery_ranking(uuid, integer, text)', 'execute'),
    'CA-5: anon não executa get_fishery_ranking';
  assert not has_function_privilege('anon', 'public.get_public_profile(uuid)', 'execute'),
    'CA-5: anon não executa get_public_profile';
end $$;

begin;
set local role anon;
do $$ begin
  begin
    perform * from public.get_ranking('all');
    raise exception 'CA-5: anon não deveria executar get_ranking';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

-- CA-6: notify_ranking não exige mais Pro — o Free F passou a Free L no dourado do mês (AR)
do $$
declare v_body text;
begin
  select body into v_body from public.notifications
  where user_id = 'd9d9d9d9-0000-0000-0000-000000000005' and kind = 'ranking' and ref = 'dourado';
  assert v_body is not null, 'CA-6: o líder Free recebe o aviso quando um Free o passa';
  assert v_body = 'Fausto passou você no ranking do mês de Dourado', 'CA-6: texto do aviso: ' || v_body;
  assert not exists (select 1 from public.notifications where user_id = 'd9d9d9d9-0000-0000-0000-000000000001'),
    'CA-6: quem passou não recebe aviso';
end $$;

-- CA-4: bloqueio no sentido "o autor me bloqueou" — F (autor) bloqueia V (quem olha)
insert into public.user_blocks (blocker_id, blocked_id) values (:'f', :'v');

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'v')::text, true);
do $$ begin
  assert not exists (select 1 from public.get_public_profile('d9d9d9d9-0000-0000-0000-000000000001')),
    'CA-4: o autor me bloqueou — perfil público indisponível';
  assert not exists (select 1 from public.get_feed(50) where user_id = 'd9d9d9d9-0000-0000-0000-000000000001'),
    'CA-4: o autor me bloqueou — fora do feed';
  assert not exists (select 1 from public.get_feed(50, null, false, 'd9d9d9d9-0000-0000-0000-000000000001')),
    'CA-4: o autor me bloqueou — lista de capturas do perfil vazia';
  assert not exists (select 1 from public.get_ranking('all', null, null, 100)
                     where user_id = 'd9d9d9d9-0000-0000-0000-000000000001'),
    'CA-4: o autor me bloqueou — fora do ranking geral';
  assert not exists (select 1 from public.get_ranking('month', 'AR', 'dourado')
                     where user_id = 'd9d9d9d9-0000-0000-0000-000000000001'),
    'CA-4: o autor me bloqueou — fora do recorte país + espécie';
  assert not exists (select 1 from public.get_fishery_ranking('d9d9d9d9-2222-0000-0000-000000000001')
                     where user_id = 'd9d9d9d9-0000-0000-0000-000000000001'),
    'CA-4: o autor me bloqueou — fora do ranking do pesqueiro';
  assert exists (select 1 from public.get_fishery_ranking('d9d9d9d9-2222-0000-0000-000000000001')
                 where catch_id = 'd9d9d9d9-1111-0000-0000-000000000030'),
    'CA-4: o resto do ranking do pesqueiro continua aparecendo';
end $$;
commit;

-- O bloqueio vale só entre os dois: P continua vendo F, e F continua se vendo
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'p')::text, true);
do $$ begin
  assert (select count(*) from public.get_public_profile('d9d9d9d9-0000-0000-0000-000000000001')) = 1,
    'CA-4: quem não foi bloqueado continua vendo o perfil';
  assert exists (select 1 from public.get_ranking('all', null, null, 100)
                 where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001'),
    'CA-4: quem não foi bloqueado continua vendo no ranking';
  assert exists (select 1 from public.get_fishery_ranking('d9d9d9d9-2222-0000-0000-000000000001')
                 where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001'),
    'CA-4: quem não foi bloqueado continua vendo no ranking do pesqueiro';
end $$;
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'f')::text, true);
do $$ begin
  assert (select is_me from public.get_public_profile(auth.uid())), 'CA-4: quem bloqueou continua vendo o próprio perfil';
  assert exists (select 1 from public.get_ranking('all', null, null, 100)
                 where catch_id = 'd9d9d9d9-1111-0000-0000-000000000001'),
    'CA-4: quem bloqueou continua se vendo no ranking';
end $$;
commit;

-- RNF-2: os índices do feed, do ranking e dos seguidores existem e servem às consultas
analyze public.catches;
analyze public.follows;
do $$
declare
  v_line text;
  v_plan text;
begin
  assert to_regclass('public.catches_caught_at_idx') is not null, 'RNF-2: índice do feed (caught_at)';
  assert to_regclass('public.catches_ranking_idx') is not null, 'RNF-2: índice parcial do ranking';
  assert to_regclass('public.follows_followee_idx') is not null, 'RNF-2: índice dos seguidores';
  -- sem varredura sequencial, o planejador tem de conseguir usar cada índice na forma da consulta
  perform set_config('enable_seqscan', 'off', true);

  v_plan := '';
  for v_line in execute 'explain (costs off) select c.id from public.catches c
                         order by c.caught_at desc limit 20' loop
    v_plan := v_plan || v_line || ' ';
  end loop;
  assert v_plan like '%catches_caught_at_idx%', 'RNF-2: feed usa catches_caught_at_idx: ' || v_plan;

  v_plan := '';
  for v_line in execute 'explain (costs off) select c.id from public.catches c
                         where c.is_private = false and c.photo_url is not null
                         order by c.size_cm desc, c.caught_at asc limit 50' loop
    v_plan := v_plan || v_line || ' ';
  end loop;
  assert v_plan like '%catches_ranking_idx%', 'RNF-2: ranking usa o índice parcial: ' || v_plan;

  v_plan := '';
  for v_line in execute 'explain (costs off) select count(*) from public.follows f
                         where f.followee_id = ''d9d9d9d9-0000-0000-0000-000000000001''' loop
    v_plan := v_plan || v_line || ' ';
  end loop;
  assert v_plan like '%follows_followee_idx%', 'RNF-2: contagem de seguidores usa follows_followee_idx: ' || v_plan;
end $$;

\echo 'OK: Free visível no feed, rankings e perfil (CHG-017)'
