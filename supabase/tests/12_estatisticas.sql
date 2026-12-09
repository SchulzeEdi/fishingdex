-- T-20 — Estatísticas do pescador (Pro): my_catch_stats (CA-1) e isolamento A ≠ B (CA-2).
-- Roda depois do shim + migrations. A = Pro (BR), B = Pro (AR), F = Free, D = dono dos pesqueiros.
\set ON_ERROR_STOP 1
\set a 'e12e12e1-0000-0000-0000-000000000001'
\set b 'e12e12e1-0000-0000-0000-000000000002'
\set f 'e12e12e1-0000-0000-0000-000000000003'
\set d 'e12e12e1-0000-0000-0000-000000000004'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'a', 'a12@test.dev', '{"name":"Pescador A12","country":"BR"}'),
  (:'b', 'b12@test.dev', '{"name":"Pescador B12","country":"AR"}'),
  (:'f', 'f12@test.dev', '{"name":"Free12","country":"US"}'),
  (:'d', 'd12@test.dev', '{"name":"Dono12","country":"BR"}');
update public.users set plan = 'pro' where id in (:'a', :'b');

insert into public.fisheries (id, owner_id, name, lat, lng, status) values
  ('e12e12e1-2222-0000-0000-000000000001', :'d', 'Lagoa Azul 12', -27.0, -49.0, 'approved'),
  ('e12e12e1-2222-0000-0000-000000000002', :'d', 'Pesqueiro do B 12', -34.6, -58.4, 'approved');

-- A: 7 capturas (3 tilápias, 2 traíras, 1 dourado, 1 pacu de mais de 12 meses atrás). Isca com
-- grafias diferentes da mesma coisa. A 6ª é de local privado: a marcação do pesqueiro é retirada
-- pelo banco.
insert into public.catches (id, user_id, species_id, size_cm, weight_kg, bait, rod, reel, line, fishery_id, is_private, photo_url) values
  ('e12e12e1-1111-0000-0000-000000000001', :'a', 'tilapia', 45, 1.8, 'Minhoca',   'Vara 1,80 m', 'Molinete 2000',    '0,30 mm', 'e12e12e1-2222-0000-0000-000000000001', false, 'https://x/a1.jpg'),
  ('e12e12e1-1111-0000-0000-000000000002', :'a', 'tilapia', 38, null, ' minhoca ', 'vara 1,80 m', 'Molinete 2000',    '0,30 mm', 'e12e12e1-2222-0000-0000-000000000001', false, null),
  ('e12e12e1-1111-0000-0000-000000000003', :'a', 'tilapia', 30, 0.9, 'Ração',     null,          'Carretilha 10000', '',        null, false, null),
  ('e12e12e1-1111-0000-0000-000000000004', :'a', 'traira',  50, 2.0, 'Isca artificial', null,    null,               null,      null, false, null),
  ('e12e12e1-1111-0000-0000-000000000005', :'a', 'traira',  50, 2.6, '   ',       null,          null,               null,      null, false, null),
  ('e12e12e1-1111-0000-0000-000000000006', :'a', 'dourado', 80, 6.0, 'Tuvira',    null,          null,               null,      'e12e12e1-2222-0000-0000-000000000001', true, null),
  ('e12e12e1-1111-0000-0000-000000000007', :'a', 'pacu',    60, null, null,       null,          null,               null,      null, false, null);

-- B: 2 capturas com isca e pesqueiro que só B usou.
insert into public.catches (id, user_id, species_id, size_cm, weight_kg, bait, rod, reel, line, fishery_id) values
  ('e12e12e1-1111-0000-0000-000000000011', :'b', 'dourado', 90, 9.5, 'Isca secreta do B', 'Vara do B', 'Carretilha do B', 'Linha do B', 'e12e12e1-2222-0000-0000-000000000002'),
  ('e12e12e1-1111-0000-0000-000000000012', :'b', 'dourado', 70, null, 'Isca secreta do B', null, null, null, null);

-- F (Free): 1 captura.
insert into public.catches (id, user_id, species_id, size_cm) values
  ('e12e12e1-1111-0000-0000-000000000021', :'f', 'tilapia', 20);

-- O registro grava caught_at = now(); aqui fixamos horários conhecidos (em UTC) para testar a
-- faixa de horário no fuso. São Paulo = UTC-3 (sem horário de verão).
update public.catches set caught_at = ((date_trunc('day', now() at time zone 'utc') - interval '35 days' + interval '10 hours 30 minutes') at time zone 'utc')
  where id = 'e12e12e1-1111-0000-0000-000000000001'; -- SP 07:30 dawn | UTC 10:30 morning
update public.catches set caught_at = ((date_trunc('day', now() at time zone 'utc') - interval '35 days' + interval '9 hours') at time zone 'utc')
  where id = 'e12e12e1-1111-0000-0000-000000000002'; -- SP 06:00 dawn | UTC 09:00 morning
update public.catches set caught_at = ((date_trunc('day', now() at time zone 'utc') - interval '3 days' + interval '21 hours') at time zone 'utc')
  where id = 'e12e12e1-1111-0000-0000-000000000003'; -- SP 18:00 dusk | UTC 21:00 night
update public.catches set caught_at = ((date_trunc('day', now() at time zone 'utc') - interval '3 days' + interval '15 hours') at time zone 'utc')
  where id = 'e12e12e1-1111-0000-0000-000000000004'; -- SP 12:00 afternoon | UTC 15:00 afternoon
update public.catches set caught_at = ((date_trunc('day', now() at time zone 'utc') - interval '10 days' + interval '2 hours') at time zone 'utc')
  where id = 'e12e12e1-1111-0000-0000-000000000005'; -- SP 23:00 night | UTC 02:00 late
update public.catches set caught_at = ((date_trunc('day', now() at time zone 'utc') - interval '10 days' + interval '1 hour') at time zone 'utc')
  where id = 'e12e12e1-1111-0000-0000-000000000006'; -- SP 22:00 night | UTC 01:00 late
update public.catches set caught_at = ((date_trunc('day', now() at time zone 'utc') - interval '400 days' + interval '15 hours') at time zone 'utc')
  where id = 'e12e12e1-1111-0000-0000-000000000007'; -- SP 12:00 afternoon | UTC 15:00 afternoon; fora dos 12 meses

-- Defesa: mesmo que a marcação do pesqueiro escape dos gatilhos (aqui desligados de propósito), a
-- captura de local privado continua fora de by_fishery.
set session_replication_role = replica;
update public.catches set fishery_id = 'e12e12e1-2222-0000-0000-000000000001'
  where id = 'e12e12e1-1111-0000-0000-000000000006';
set session_replication_role = default;
do $$ begin
  assert (select fishery_id from public.catches where id = 'e12e12e1-1111-0000-0000-000000000006') is not null,
    'preparo: captura privada com pesqueiro forçado';
end $$;

-- ===================== CA-1: números do próprio pescador =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'a')::text, true);
do $$
declare
  v jsonb := public.my_catch_stats('America/Sao_Paulo');
  e jsonb;
  m jsonb;
  n integer;
begin
  -- CA-1: total e fuso
  assert (v->>'total')::int = 7, 'CA-1: total = 7 capturas de A (inclusive a de mais de 12 meses)';
  assert v->>'tz' = 'America/Sao_Paulo', 'CA-1: fuso pedido é o usado';

  -- CA-1: por espécie (quantidade e maior peixe)
  select x into e from jsonb_array_elements(v->'by_species') x where x->>'key' = 'tilapia';
  assert (e->>'count')::int = 3, 'CA-1: 3 tilápias';
  assert (e->>'best_cm')::numeric = 45 and (e->>'best_kg')::numeric = 1.8, 'CA-1: maior tilápia 45 cm / 1,8 kg';
  assert e->>'best_catch_id' = 'e12e12e1-1111-0000-0000-000000000001', 'CA-1: id do maior peixe';
  assert e->'label' = 'null'::jsonb, 'CA-1: espécie sem label (o app traduz)';
  select x into e from jsonb_array_elements(v->'by_species') x where x->>'key' = 'traira';
  assert (e->>'count')::int = 2, 'CA-1: 2 traíras';
  assert e->>'best_catch_id' = 'e12e12e1-1111-0000-0000-000000000005', 'CA-1: empate no tamanho = o mais pesado';
  assert (v->'by_species'->0->>'key') = 'tilapia', 'CA-1: mais capturas primeiro';
  assert jsonb_array_length(v->'by_species') = 4, 'CA-1: 4 espécies';
  select x into e from jsonb_array_elements(v->'by_species') x where x->>'key' = 'pacu';
  assert (e->>'count')::int = 1, 'CA-1: captura de mais de 12 meses conta na espécie';

  -- CA-1: por isca (grafias diferentes agrupam; isca em branco fica fora)
  select x into e from jsonb_array_elements(v->'by_bait') x where x->>'key' = 'minhoca';
  assert (e->>'count')::int = 2, 'CA-1: "Minhoca" e " minhoca " são a mesma isca';
  assert lower(e->>'label') = 'minhoca', 'CA-1: label é a grafia do pescador';
  assert (e->>'best_cm')::numeric = 45, 'CA-1: maior peixe na minhoca';
  assert (v->'by_bait'->0->>'key') = 'minhoca', 'CA-1: isca que mais deu primeiro';
  assert jsonb_array_length(v->'by_bait') = 4, 'CA-1: minhoca, ração, isca artificial, tuvira (em branco fora)';

  -- CA-1: equipamento (vara, molinete/carretilha, linha)
  select x into e from jsonb_array_elements(v->'by_rod') x where x->>'key' = 'vara 1,80 m';
  assert (e->>'count')::int = 2 and jsonb_array_length(v->'by_rod') = 1, 'CA-1: vara';
  select x into e from jsonb_array_elements(v->'by_reel') x where x->>'key' = 'molinete 2000';
  assert (e->>'count')::int = 2, 'CA-1: molinete';
  select x into e from jsonb_array_elements(v->'by_reel') x where x->>'key' = 'carretilha 10000';
  assert (e->>'count')::int = 1 and (e->>'best_cm')::numeric = 30, 'CA-1: carretilha';
  select x into e from jsonb_array_elements(v->'by_line') x where x->>'key' = '0,30 mm';
  assert (e->>'count')::int = 2 and jsonb_array_length(v->'by_line') = 1, 'CA-1: linha (vazia fica fora)';

  -- CA-1: faixa de horário no fuso de São Paulo
  select x into e from jsonb_array_elements(v->'by_hour') x where x->>'key' = 'dawn';
  assert (e->>'count')::int = 2, 'CA-1: 2 no amanhecer (SP)';
  select x into e from jsonb_array_elements(v->'by_hour') x where x->>'key' = 'night';
  assert (e->>'count')::int = 2 and (e->>'best_cm')::numeric = 80, 'CA-1: 2 à noite (SP), maior = dourado';
  select x into e from jsonb_array_elements(v->'by_hour') x where x->>'key' = 'dusk';
  assert (e->>'count')::int = 1, 'CA-1: 1 no fim de tarde (SP)';
  select x into e from jsonb_array_elements(v->'by_hour') x where x->>'key' = 'afternoon';
  assert (e->>'count')::int = 2, 'CA-1: 2 à tarde (SP), inclusive a antiga';
  assert not exists (select 1 from jsonb_array_elements(v->'by_hour') x where x->>'key' in ('late', 'morning')),
    'CA-1: faixas sem captura não aparecem';

  -- CA-1: por pesqueiro (local privado não conta)
  assert jsonb_array_length(v->'by_fishery') = 1, 'CA-1: só a Lagoa Azul';
  e := v->'by_fishery'->0;
  assert e->>'key' = 'e12e12e1-2222-0000-0000-000000000001' and e->>'label' = 'Lagoa Azul 12', 'CA-1: nome do pesqueiro';
  assert (e->>'count')::int = 2 and (e->>'best_cm')::numeric = 45,
    'CA-1: privada (dourado 80) fora do pesqueiro, mesmo com a marcação forçada';

  -- CA-1: evolução por mês — 12 meses, o último é o atual, contagem igual à da tabela
  assert jsonb_array_length(v->'by_month') = 12, 'CA-1: 12 meses';
  assert v->'by_month'->11->>'month' = to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM'), 'CA-1: termina no mês atual';
  select sum((x->>'count')::int) into n from jsonb_array_elements(v->'by_month') x;
  assert n = 6, 'CA-1: soma dos meses = capturas dos últimos 12 meses (a de 400 dias fica fora do gráfico)';
  assert n < (v->>'total')::int, 'CA-1: captura antiga entra no total, não no gráfico por mês';
  for m in select x from jsonb_array_elements(v->'by_month') x loop
    assert (m->>'count')::int = (
      select count(*) from public.catches c
      where c.user_id = auth.uid()
        and to_char(c.caught_at at time zone 'America/Sao_Paulo', 'YYYY-MM') = m->>'month'
    ), 'CA-1: contagem do mês ' || (m->>'month');
    assert ((m->>'count')::int = 0) = (m->'best_cm' = 'null'::jsonb), 'CA-1: mês vazio sem maior peixe';
  end loop;
end $$;
commit;

-- CA-1: o fuso muda a faixa de horário; fuso inválido cai no padrão do país (BR)
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'a')::text, true);
do $$
declare
  v jsonb := public.my_catch_stats('UTC');
  e jsonb;
begin
  assert v->>'tz' = 'UTC';
  select x into e from jsonb_array_elements(v->'by_hour') x where x->>'key' = 'morning';
  assert (e->>'count')::int = 2, 'CA-1: em UTC as do amanhecer de SP viram manhã';
  select x into e from jsonb_array_elements(v->'by_hour') x where x->>'key' = 'late';
  assert (e->>'count')::int = 2, 'CA-1: em UTC as da noite de SP viram madrugada';

  assert public.my_catch_stats('Marte/Olympus')->>'tz' = 'America/Sao_Paulo', 'CA-1: fuso inexistente = padrão do país';
  assert public.my_catch_stats('+03')->>'tz' = 'America/Sao_Paulo', 'CA-1: offset POSIX recusado';
  assert public.my_catch_stats('  ')->>'tz' = 'America/Sao_Paulo', 'CA-1: vazio = padrão do país';
  assert public.my_catch_stats()->>'tz' = 'America/Sao_Paulo', 'CA-1: sem parâmetro = padrão do país';
  assert (public.my_catch_stats()->>'total')::int = 7;
end $$;
commit;

-- ===================== CA-2: um usuário nunca recebe dados de outro =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'a')::text, true);
do $$
declare
  v jsonb := public.my_catch_stats('America/Sao_Paulo');
begin
  assert (v->>'total')::int = 7, 'CA-2: A vê só as suas 7';
  assert position('e12e12e1-1111-0000-0000-00000000001' in v::text) = 0, 'CA-2: nenhum id de captura de B';
  assert position('e12e12e1-1111-0000-0000-000000000021' in v::text) = 0, 'CA-2: nenhum id de captura de F';
  assert position('secreta do b' in lower(v::text)) = 0, 'CA-2: isca de B não aparece para A';
  assert position('pesqueiro do b' in lower(v::text)) = 0, 'CA-2: pesqueiro de B não aparece para A';
  assert position('do b' in lower(v::text)) = 0, 'CA-2: equipamento de B não aparece para A';
  assert (select (x->>'count')::int from jsonb_array_elements(v->'by_species') x where x->>'key' = 'dourado') = 1,
    'CA-2: o dourado de A, não os de B';
end $$;
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'b')::text, true);
do $$
declare
  v jsonb := public.my_catch_stats();
begin
  assert (v->>'total')::int = 2, 'CA-2: B vê só as suas 2';
  assert v->>'tz' = 'America/Argentina/Buenos_Aires', 'CA-2: fuso padrão do país de B';
  assert jsonb_array_length(v->'by_species') = 1 and v->'by_species'->0->>'key' = 'dourado', 'CA-2: só dourado';
  assert (v->'by_species'->0->>'best_cm')::numeric = 90, 'CA-2: maior de B é o dele (90), não o de A';
  assert position('e12e12e1-1111-0000-0000-00000000000' in v::text) = 0, 'CA-2: nenhum id de captura de A';
  assert position('minhoca' in lower(v::text)) = 0, 'CA-2: isca de A não aparece para B';
  assert position('lagoa azul' in lower(v::text)) = 0, 'CA-2: pesqueiro de A não aparece para B';
  assert (v->'by_bait'->0->>'count')::int = 2 and lower(v->'by_bait'->0->>'label') = 'isca secreta do b';
end $$;
commit;

-- CA-2: não existe versão que receba um usuário (não há como pedir as capturas de outro)
do $$ begin
  assert (
    select string_agg(pg_get_function_identity_arguments(p.oid), ' | ')
    from pg_proc p
    join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and p.proname = 'my_catch_stats'
  ) = 'p_tz text', 'CA-2: uma só versão, sem parâmetro de usuário';
end $$;

-- CA-2: Free recebe pro_required (o app mostra a prévia de exemplo); sem login, not_authenticated
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'f')::text, true);
do $$ begin
  begin
    perform public.my_catch_stats();
    raise exception 'esperava pro_required';
  exception when others then
    if sqlerrm <> 'pro_required' then raise; end if;
  end;
end $$;
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claims', '', true);
do $$ begin
  begin
    perform public.my_catch_stats();
    raise exception 'esperava not_authenticated';
  exception when others then
    if sqlerrm <> 'not_authenticated' then raise; end if;
  end;
end $$;
commit;

begin;
set local role anon;
do $$ begin
  begin
    perform public.my_catch_stats();
    raise exception 'esperava sem permissão (anon)';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

\echo 'OK: estatísticas do pescador'
