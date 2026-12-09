-- Testes do recorte de período no ranking do pesqueiro (PRD-V1-02 T-18: RF-3, D-17).
-- Roda depois do shim + migrations (e dos testes anteriores, por isso só olha os próprios
-- pesqueiros). Recortes iguais aos do ranking geral: mês e ano corrente (UTC) e sempre.
-- O = dono do pesqueiro            V = pescador que olha (AR, Free)
-- M = Free, maior do mês (40 cm)   N = Free, 2º do mês (35 cm)
-- Y = Free, captura de 1º de janeiro deste ano (50 cm)
-- A = Pro, captura de 31 de dezembro do ano passado (58 cm, recorde de sempre)
-- Em janeiro o "mês" e o "ano" começam no mesmo dia: a captura de Y entra no mês também, e
-- as contas abaixo levam isso em conta (o teste passa em qualquer dia do ano).
\set ON_ERROR_STOP 1
\set o 'd14d14d1-0000-0000-0000-000000000001'
\set v 'd14d14d1-0000-0000-0000-000000000002'
\set m 'd14d14d1-0000-0000-0000-000000000003'
\set n 'd14d14d1-0000-0000-0000-000000000004'
\set y 'd14d14d1-0000-0000-0000-000000000005'
\set a 'd14d14d1-0000-0000-0000-000000000006'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'o', 'o14@test.dev', '{"name":"Dono14","country":"BR"}'),
  (:'v', 'v14@test.dev', '{"name":"Vicente14","country":"AR"}'),
  (:'m', 'm14@test.dev', '{"name":"Marta14","country":"BR"}'),
  (:'n', 'n14@test.dev', '{"name":"Nico14","country":"BR"}'),
  (:'y', 'y14@test.dev', '{"name":"Yara14","country":"BR"}'),
  (:'a', 'a14@test.dev', '{"name":"Antigo14","country":"BR"}');
update public.users set plan = 'pro' where id = :'a';

-- Básico aprovado com capturas, Básico aprovado sem nenhuma e um em análise
insert into public.fisheries (id, owner_id, name, lat, lng, status) values
  ('d14d14d1-2222-0000-0000-000000000001', :'o', 'Lagoa do Mes', -27.0, -49.0, 'approved'),
  ('d14d14d1-2222-0000-0000-000000000002', :'o', 'Lagoa Vazia', -27.0, -49.0, 'approved'),
  ('d14d14d1-2222-0000-0000-000000000003', :'o', 'Lagoa Pendente14', -27.0, -49.0, 'pending');

insert into public.catches (id, user_id, species_id, size_cm, photo_url, fishery_id) values
  ('d14d14d1-1111-0000-0000-000000000001', :'m', 'tilapia', 40, 'https://x/m14.jpg', 'd14d14d1-2222-0000-0000-000000000001'),
  ('d14d14d1-1111-0000-0000-000000000002', :'n', 'tilapia', 35, 'https://x/n14.jpg', 'd14d14d1-2222-0000-0000-000000000001'),
  ('d14d14d1-1111-0000-0000-000000000003', :'y', 'tilapia', 50, 'https://x/y14.jpg', 'd14d14d1-2222-0000-0000-000000000001'),
  ('d14d14d1-1111-0000-0000-000000000004', :'a', 'tilapia', 58, 'https://x/a14.jpg', 'd14d14d1-2222-0000-0000-000000000001');
-- O servidor carimba a data do registro; aqui ela é movida para os cantos dos recortes.
update public.catches
set caught_at = (date_trunc('year', now() at time zone 'utc') at time zone 'utc') + interval '1 hour'
where id = 'd14d14d1-1111-0000-0000-000000000003';
update public.catches
set caught_at = (date_trunc('year', now() at time zone 'utc') at time zone 'utc') - interval '1 day'
where id = 'd14d14d1-1111-0000-0000-000000000004';

-- ===================== V (logado, não é dono) olha a ficha =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'v')::text, true);
do $$
declare
  f constant uuid := 'd14d14d1-2222-0000-0000-000000000001';
  jan constant boolean := extract(month from now() at time zone 'utc') = 1;
begin
  -- Mês: só o que foi pescado desde o dia 1º do mês corrente (UTC)
  assert (select count(*) from public.get_fishery_ranking(f, 10, 'month')) = case when jan then 3 else 2 end,
    'CA-2: mês traz só as capturas do mês corrente';
  assert (select catch_id from public.get_fishery_ranking(f, 10, 'month') where rank_position = 1)
    = case when jan then 'd14d14d1-1111-0000-0000-000000000003'::uuid
           else 'd14d14d1-1111-0000-0000-000000000001'::uuid end,
    'CA-2: o maior do mês fica em 1º';
  assert not exists (select 1 from public.get_fishery_ranking(f, 10, 'month')
                     where catch_id = 'd14d14d1-1111-0000-0000-000000000004'),
    'CA-2: captura do ano passado fora do mês';

  -- Ano: desde 1º de janeiro do ano corrente (UTC); posições renumeradas dentro do recorte
  assert (select count(*) from public.get_fishery_ranking(f, 10, 'year')) = 3,
    'CA-2: ano traz as 3 capturas deste ano';
  assert (select catch_id from public.get_fishery_ranking(f, 10, 'year') where rank_position = 1)
    = 'd14d14d1-1111-0000-0000-000000000003',
    'CA-2: o maior do ano (50 cm) fica em 1º';
  assert (select rank_position from public.get_fishery_ranking(f, 10, 'year')
          where catch_id = 'd14d14d1-1111-0000-0000-000000000001') = 2,
    'CA-2: posição renumerada dentro do ano (40 cm = 2º)';
  assert not exists (select 1 from public.get_fishery_ranking(f, 10, 'year')
                     where catch_id = 'd14d14d1-1111-0000-0000-000000000004'),
    'CA-2: captura do ano passado fora do ano';

  -- Sempre: tudo, com o recorde de sempre em 1º e o plano do autor no fim (selo, T-22)
  assert (select count(*) from public.get_fishery_ranking(f, 10, 'all')) = 4,
    'CA-2: sempre traz as 4 capturas';
  assert (select catch_id from public.get_fishery_ranking(f, 10, 'all') where rank_position = 1)
    = 'd14d14d1-1111-0000-0000-000000000004',
    'CA-2: o recorde de sempre (58 cm) fica em 1º';
  assert (select user_plan from public.get_fishery_ranking(f, 10, 'all')
          where catch_id = 'd14d14d1-1111-0000-0000-000000000004') = 'pro',
    'CA-2: o ranking com período continua devolvendo o plano do autor';

  -- Chamada antiga (apps 11/16, sem período) = comportamento de antes: sempre
  assert (select count(*) from public.get_fishery_ranking(f)) = 4,
    'CA-2: sem parâmetro de período = sempre (posicional, só o id)';
  assert (select count(*) from public.get_fishery_ranking(f, 10)) = 4,
    'CA-2: sem parâmetro de período = sempre (id + limite)';
  assert (select count(*) from public.get_fishery_ranking(p_id => f, p_limit => 10)) = 4,
    'CA-2: chamada por nome sem p_period (como o PostgREST faz) = sempre';
  assert (select count(*) from public.get_fishery_ranking(p_id => f)) = 4,
    'CA-2: chamada por nome só com p_id = sempre';
  assert (select catch_id from public.get_fishery_ranking(p_id => f, p_limit => 10) where rank_position = 1)
    = 'd14d14d1-1111-0000-0000-000000000004',
    'CA-2: chamada antiga mantém a ordem de sempre';
  assert (select count(*) from public.get_fishery_ranking(p_id => f, p_limit => 10, p_period => 'year')) = 3,
    'CA-2: chamada por nome com p_period (app novo) aplica o recorte';

  -- Período desconhecido ou nulo vale como sempre (igual ao get_ranking)
  assert (select count(*) from public.get_fishery_ranking(f, 10, null)) = 4, 'CA-2: período nulo = sempre';
  assert (select count(*) from public.get_fishery_ranking(f, 10, 'week')) = 4, 'CA-2: período desconhecido = sempre';

  -- Limite continua valendo dentro do recorte
  assert (select count(*) from public.get_fishery_ranking(f, 1, 'year')) = 1, 'CA-2: limite dentro do recorte';
  assert (select catch_id from public.get_fishery_ranking(f, 1, 'year'))
    = 'd14d14d1-1111-0000-0000-000000000003', 'CA-2: limite 1 traz o maior do ano';

  -- Pesqueiro aprovado sem capturas: lista vazia (a tela convida a registrar)
  assert (select count(*) from public.get_fishery_ranking('d14d14d1-2222-0000-0000-000000000002', 10, 'month')) = 0,
    'CA-2: pesqueiro sem capturas no mês = vazio';
  -- Em análise continua sem ranking em qualquer recorte
  assert (select count(*) from public.get_fishery_ranking('d14d14d1-2222-0000-0000-000000000003', 10, 'month')) = 0,
    'CA-2: pesqueiro em análise sem ranking (mês)';
  assert (select count(*) from public.get_fishery_ranking('d14d14d1-2222-0000-0000-000000000003', 10, 'all')) = 0,
    'CA-2: pesqueiro em análise sem ranking (sempre)';
end $$;
commit;

-- ===================== Contrato da função (apps publicados + app novo) =====================
do $$
declare
  fn constant regprocedure := 'public.get_fishery_ranking(uuid, integer, text)'::regprocedure;
begin
  assert (select count(*) from pg_proc p join pg_namespace s on s.oid = p.pronamespace
          where s.nspname = 'public' and p.proname = 'get_fishery_ranking') = 1,
    'CA-2: uma única função get_fishery_ranking (sem overload ambíguo para o PostgREST)';
  -- proargnames traz também as colunas de saída (returns table): compara só as 3 de entrada.
  assert (select pronargs from pg_proc where oid = fn) = 3, 'CA-2: 3 parâmetros de entrada';
  assert (select (proargnames)[1:3] from pg_proc where oid = fn) = array['p_id', 'p_limit', 'p_period'],
    'CA-2: parâmetros p_id, p_limit e p_period, nessa ordem';
  assert (select pronargdefaults from pg_proc where oid = fn) = 2,
    'CA-2: p_limit e p_period têm default (a chamada antiga resolve)';
  assert pg_get_function_arguments(fn)
    = 'p_id uuid, p_limit integer DEFAULT 10, p_period text DEFAULT ''all''::text',
    'CA-2: defaults: ' || pg_get_function_arguments(fn);
  assert pg_get_function_result(fn)
    = 'TABLE(rank_position bigint, catch_id uuid, user_id uuid, user_name text, user_country text, '
      'species_id text, size_cm real, photo_url text, caught_at timestamp with time zone, user_plan text)',
    'CA-2: mesmas colunas, mesma ordem, user_plan no fim: ' || pg_get_function_result(fn);
  assert (select prosecdef from pg_proc where oid = fn), 'CA-2: security definer';
  assert (select provolatile from pg_proc where oid = fn) = 's', 'CA-2: stable';
  assert (select proconfig from pg_proc where oid = fn) = array['search_path=""'],
    'CA-2: search_path vazio';
  assert has_function_privilege('authenticated', fn, 'execute'), 'CA-2: logado executa';
  assert not has_function_privilege('anon', fn, 'execute'), 'CA-2: anon não executa';
end $$;

begin;
set local role anon;
do $$ begin
  begin
    perform * from public.get_fishery_ranking('d14d14d1-2222-0000-0000-000000000001', 10, 'month');
    raise exception 'CA-2: anon não deveria ver o ranking do pesqueiro';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

\echo 'OK: ranking do pesqueiro com recortes mês, ano e sempre (T-18)'
