-- Testes do painel de tração e da contagem de compartilhamentos (PRD-V1-02 T-14, CHG-017).
-- Roda depois do shim + migrations + testes anteriores, no MESMO banco. Para os números serem
-- exatos, as contas criadas pelos testes anteriores ficam marcadas como internas durante este
-- arquivo (e voltam ao fim); pesqueiros, que contam qualquer dono, são comparados com uma linha
-- de base tirada antes de criar os deste teste.
--
-- A = admin (BR)              B = pescador BR, 2 capturas (1 no pesqueiro F1)
-- C = pescador BR, 1 captura com local privado (a marcação de F1 é retirada)
-- R = pescador AR, 3 capturas (1 no pesqueiro F2; 2 de 40 dias atrás)
-- U = Pro dos EUA, sem captura, conta criada há 60 dias
-- N = pescador sem país, 2 capturas      I = conta interna (Pro, BR, 3 capturas)
-- X = banido (BR, 2 capturas)
\set ON_ERROR_STOP 1
\set a 'fa11fa11-0000-0000-0000-000000000001'
\set b 'fa11fa11-0000-0000-0000-000000000002'
\set c 'fa11fa11-0000-0000-0000-000000000003'
\set r 'fa11fa11-0000-0000-0000-000000000004'
\set u 'fa11fa11-0000-0000-0000-000000000005'
\set n 'fa11fa11-0000-0000-0000-000000000006'
\set i 'fa11fa11-0000-0000-0000-000000000007'
\set x 'fa11fa11-0000-0000-0000-000000000008'

-- Contas dos testes anteriores saem da conta durante este arquivo (restauradas no fim).
create temp table t11_preexisting as select id from public.users where not is_internal;
update public.users set is_internal = true where id in (select id from t11_preexisting);

insert into auth.users (id, email, raw_user_meta_data) values
  (:'a', 'admin11@test.dev', '{"name":"Admin11","country":"BR"}'),
  (:'b', 'b11@test.dev', '{"name":"Bento11","country":"BR"}'),
  (:'c', 'c11@test.dev', '{"name":"Caio11","country":"BR"}'),
  (:'r', 'r11@test.dev', '{"name":"Rosario11","country":"AR"}'),
  (:'u', 'u11@test.dev', '{"name":"Uma11","country":"US"}'),
  (:'n', 'n11@test.dev', '{"name":"Nina11"}'),
  (:'i', 'i11@test.dev', '{"name":"Interno11","country":"BR"}'),
  (:'x', 'x11@test.dev', '{"name":"Banido11","country":"BR"}');
insert into public.admins (user_id) values (:'a') on conflict do nothing;
update public.users set plan = 'pro' where id in (:'u', :'i');
update public.users set created_at = now() - interval '60 days' where id = :'u';

-- Linha de base do painel (antes dos pesqueiros deste teste).
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'a')::text, true);
select set_config('t11.base', public.admin_traction()::text, false);
commit;

insert into public.fisheries (id, owner_id, name, lat, lng, country, status, partner_until) values
  ('fa11fa11-2222-0000-0000-000000000001', :'b', 'Lagoa Tracao BR', -27.0, -49.0, 'BR', 'approved', null),
  ('fa11fa11-2222-0000-0000-000000000002', :'r', 'Laguna Tracao AR', -34.6, -58.4, 'AR', 'approved', now() + interval '30 days'),
  ('fa11fa11-2222-0000-0000-000000000003', :'b', 'Lagoa Pendente', -27.0, -49.0, 'BR', 'pending', null),
  ('fa11fa11-2222-0000-0000-000000000004', :'u', 'Pond Tracao US', 30.0, -97.0, 'US', 'approved', now() - interval '1 day'),
  ('fa11fa11-2222-0000-0000-000000000005', :'i', 'Lagoa da Conta Interna', -27.0, -49.0, 'BR', 'approved', null);

insert into public.catches (id, user_id, species_id, size_cm, photo_url, is_private, fishery_id) values
  ('fa11fa11-1111-0000-0000-000000000001', :'b', 'tilapia', 30, 'https://x/b1.jpg', false, 'fa11fa11-2222-0000-0000-000000000001'),
  ('fa11fa11-1111-0000-0000-000000000002', :'b', 'tilapia', 32, 'https://x/b2.jpg', false, null),
  ('fa11fa11-1111-0000-0000-000000000003', :'c', 'tilapia', 28, 'https://x/c1.jpg', true, 'fa11fa11-2222-0000-0000-000000000001'),
  ('fa11fa11-1111-0000-0000-000000000004', :'r', 'tilapia', 35, 'https://x/r1.jpg', false, 'fa11fa11-2222-0000-0000-000000000002'),
  ('fa11fa11-1111-0000-0000-000000000005', :'r', 'tilapia', 36, 'https://x/r2.jpg', false, null),
  ('fa11fa11-1111-0000-0000-000000000006', :'r', 'tilapia', 37, 'https://x/r3.jpg', false, null),
  ('fa11fa11-1111-0000-0000-000000000007', :'n', 'tilapia', 25, 'https://x/n1.jpg', false, null),
  ('fa11fa11-1111-0000-0000-000000000008', :'n', 'tilapia', 26, 'https://x/n2.jpg', false, null),
  ('fa11fa11-1111-0000-0000-000000000009', :'i', 'tilapia', 40, 'https://x/i1.jpg', false, 'fa11fa11-2222-0000-0000-000000000001'),
  ('fa11fa11-1111-0000-0000-000000000010', :'i', 'tilapia', 41, 'https://x/i2.jpg', false, null),
  ('fa11fa11-1111-0000-0000-000000000011', :'i', 'tilapia', 42, 'https://x/i3.jpg', false, null),
  ('fa11fa11-1111-0000-0000-000000000012', :'x', 'tilapia', 20, 'https://x/x1.jpg', false, null),
  ('fa11fa11-1111-0000-0000-000000000013', :'x', 'tilapia', 21, 'https://x/x2.jpg', false, null);
-- 2 capturas de R ficam 40 dias para trás (fora da janela de 30 dias).
update public.catches set caught_at = now() - interval '40 days'
where id in ('fa11fa11-1111-0000-0000-000000000005', 'fa11fa11-1111-0000-0000-000000000006');
select set_config('t11.old_week',
  (select to_char(date_trunc('week', caught_at at time zone 'utc'), 'YYYY-MM-DD')
   from public.catches where id = 'fa11fa11-1111-0000-0000-000000000005'), false);
update public.users set banned_at = now() where id = :'x';

do $$ begin
  assert (select fishery_id from public.catches where id = 'fa11fa11-1111-0000-0000-000000000003') is null,
    'preparação: captura com local privado perde a marcação do pesqueiro';
end $$;

-- =====================================================================================
-- CA-1: users.is_internal (default false) que só o admin altera (admin_set_user_internal)
-- =====================================================================================
do $$ begin
  assert (select count(*) from public.users
          where id::text like 'fa11fa11-0000-%' and is_internal) = 0,
    'CA-1: conta nova nasce com is_internal = false';
end $$;

-- Pescador não se marca (nem se desmarca) como interno, mas segue editando o perfil.
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'b')::text, true);
do $$ begin
  begin
    update public.users set is_internal = true where id = auth.uid();
    raise exception 'CA-1: pescador não pode alterar is_internal';
  exception when insufficient_privilege then null;
  end;
  update public.users set name = 'Bento' where id = auth.uid();
  assert (select name from public.users where id = auth.uid()) = 'Bento',
    'CA-1: o resto do perfil continua editável';
end $$;
commit;

-- Admin marca contas internas (inclusive a própria) e o painel deixa de contá-las.
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'a')::text, true);
do $$
declare
  v_before integer := (public.admin_traction() -> 'accounts' ->> 'total')::integer;
begin
  assert public.admin_set_user_internal('fa11fa11-0000-0000-0000-000000000007', true) = true,
    'CA-1: admin marca a conta interna';
  assert (public.admin_traction() -> 'accounts' ->> 'total')::integer = v_before - 1,
    'CA-1: conta interna sai do total';
  assert public.admin_set_user_internal(auth.uid(), true) = true,
    'CA-1: admin marca a própria conta';
  assert (public.admin_traction() -> 'accounts' ->> 'total')::integer = v_before - 2,
    'CA-1: a conta do admin também sai do total';
  -- Marcar e desmarcar.
  perform public.admin_set_user_internal('fa11fa11-0000-0000-0000-000000000002', true);
  assert public.admin_set_user_internal('fa11fa11-0000-0000-0000-000000000002', false) = false,
    'CA-1: admin desmarca';
  begin
    perform public.admin_set_user_internal('fa11fa11-0000-0000-0000-0000000000ff', true);
    raise exception 'CA-1: esperava user_not_found';
  exception when others then
    if sqlerrm <> 'user_not_found' then raise; end if;
  end;
  begin
    perform public.admin_set_user_internal('fa11fa11-0000-0000-0000-000000000002', null);
    raise exception 'CA-1: esperava invalid_value';
  exception when others then
    if sqlerrm <> 'invalid_value' then raise; end if;
  end;
end $$;
commit;

do $$ begin
  assert (select is_internal from public.users where id = 'fa11fa11-0000-0000-0000-000000000007'),
    'CA-1: I ficou interna';
  assert (select is_internal from public.users where id = 'fa11fa11-0000-0000-0000-000000000001'),
    'CA-1: A ficou interna';
  assert not (select is_internal from public.users where id = 'fa11fa11-0000-0000-0000-000000000002'),
    'CA-1: B voltou a ser pescador';
end $$;

-- =====================================================================================
-- CA-2: log_catch_share grava 1 linha por toque, só para captura que o usuário vê;
--       ninguém grava direto na tabela e só o admin lê
-- =====================================================================================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'b')::text, true);
do $$
declare
  v_state_private text;
  v_msg_private text;
  v_state_missing text;
  v_msg_missing text;
begin
  assert public.log_catch_share('fa11fa11-1111-0000-0000-000000000001') = true,
    'CA-2: compartilha a própria captura';
  assert public.log_catch_share('fa11fa11-1111-0000-0000-000000000004') = true,
    'CA-2: compartilha captura pública de outro pescador';

  -- Captura com local privado de outro pescador e id inexistente: mesmo erro (não vaza existência).
  begin
    perform public.log_catch_share('fa11fa11-1111-0000-0000-000000000003');
    raise exception 'CA-2: esperava erro (local privado de outro)';
  exception when others then
    get stacked diagnostics v_state_private = returned_sqlstate, v_msg_private = message_text;
  end;
  begin
    perform public.log_catch_share('fa11fa11-1111-0000-0000-0000000000ff');
    raise exception 'CA-2: esperava erro (captura inexistente)';
  exception when others then
    get stacked diagnostics v_state_missing = returned_sqlstate, v_msg_missing = message_text;
  end;
  assert v_msg_private = 'catch_not_found' and v_state_private = 'P0001',
    format('CA-2: local privado de outro = catch_not_found (veio %s %s)', v_state_private, v_msg_private);
  assert v_msg_missing = v_msg_private and v_state_missing = v_state_private,
    'CA-2: inexistente e privada de outro dão a mesma resposta';

  -- Autor banido, autor bloqueado e captura denunciada por mim não são vistos: não contam.
  begin
    perform public.log_catch_share('fa11fa11-1111-0000-0000-000000000012');
    raise exception 'CA-2: esperava catch_not_found (autor banido)';
  exception when others then
    if sqlerrm <> 'catch_not_found' then raise; end if;
  end;
  insert into public.user_blocks (blocked_id) values ('fa11fa11-0000-0000-0000-000000000006');
  begin
    perform public.log_catch_share('fa11fa11-1111-0000-0000-000000000007');
    raise exception 'CA-2: esperava catch_not_found (autor bloqueado)';
  exception when others then
    if sqlerrm <> 'catch_not_found' then raise; end if;
  end;
  insert into public.reports (catch_id, reason) values ('fa11fa11-1111-0000-0000-000000000005', 'teste');
  begin
    perform public.log_catch_share('fa11fa11-1111-0000-0000-000000000005');
    raise exception 'CA-2: esperava catch_not_found (denunciada por mim)';
  exception when others then
    if sqlerrm <> 'catch_not_found' then raise; end if;
  end;

  -- Tabela: ninguém grava direto e o pescador não lê nem os próprios toques.
  begin
    insert into public.catch_shares (catch_id, user_id)
    values ('fa11fa11-1111-0000-0000-000000000001', auth.uid());
    raise exception 'CA-2: esperava sem permissão de gravar direto';
  exception when insufficient_privilege then null;
  end;
  assert (select count(*) from public.catch_shares) = 0, 'CA-2: pescador não lê os toques';
end $$;
commit;

-- C compartilha a própria captura com local privado (o card não mostra o local).
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'c')::text, true);
do $$ begin
  assert public.log_catch_share('fa11fa11-1111-0000-0000-000000000003') = true,
    'CA-2: dono compartilha a própria captura com local privado';
  assert (select count(*) from public.catch_shares) = 0, 'CA-2: C não lê os toques de ninguém';
end $$;
commit;

-- O bloqueio vale nos dois sentidos: N (bloqueado por B) não vê a captura de B.
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'n')::text, true);
do $$ begin
  begin
    perform public.log_catch_share('fa11fa11-1111-0000-0000-000000000001');
    raise exception 'CA-2: esperava catch_not_found (quem me bloqueou)';
  exception when others then
    if sqlerrm <> 'catch_not_found' then raise; end if;
  end;
end $$;
commit;

-- Conta interna: grava (o painel é que não conta) e tem teto anti-abuso de 100 toques em 24 h.
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'i')::text, true);
do $$ begin
  assert public.log_catch_share('fa11fa11-1111-0000-0000-000000000009') = true,
    'CA-2: conta interna também grava o toque';
end $$;
commit;
insert into public.catch_shares (catch_id, user_id)
select 'fa11fa11-1111-0000-0000-000000000009', :'i' from generate_series(1, 99);
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'i')::text, true);
do $$ begin
  assert public.log_catch_share('fa11fa11-1111-0000-0000-000000000009') = false,
    'CA-2: acima de 100 toques em 24 h não grava (e não dá erro)';
end $$;
commit;
do $$ begin
  assert (select count(*) from public.catch_shares where user_id = 'fa11fa11-0000-0000-0000-000000000007') = 100,
    'CA-2: o 101º toque não foi gravado';
end $$;
update public.catch_shares set created_at = now() - interval '25 hours'
where user_id = :'i';
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'i')::text, true);
do $$ begin
  assert public.log_catch_share('fa11fa11-1111-0000-0000-000000000009') = true,
    'CA-2: toques de mais de 24 h não contam para o teto';
end $$;
commit;

-- Admin lê os toques.
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'a')::text, true);
do $$ begin
  assert (select count(*) from public.catch_shares
          where user_id in ('fa11fa11-0000-0000-0000-000000000002', 'fa11fa11-0000-0000-0000-000000000003')) = 3,
    'CA-2: admin lê os toques (B 2, C 1)';
end $$;
commit;

-- Sem login: nem RPC nem tabela.
begin;
set local role anon;
do $$ begin
  begin
    perform public.log_catch_share('fa11fa11-1111-0000-0000-000000000001');
    raise exception 'CA-2: anon não conta toque';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.catch_shares;
    raise exception 'CA-2: anon não lê os toques';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

-- =====================================================================================
-- CA-3: admin_traction (só admin) devolve os números sem contas internas
-- =====================================================================================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'a')::text, true);
do $$
declare
  j jsonb := public.admin_traction();
  s jsonb := public.admin_traction(now() - interval '30 days');
  base jsonb := current_setting('t11.base')::jsonb;
  w jsonb := j -> 'catches_per_week';
  this_week text := to_char(date_trunc('week', now() at time zone 'utc'), 'YYYY-MM-DD');
  old_week text := current_setting('t11.old_week');
  k jsonb := j -> 'by_country';
  kb jsonb := base -> 'by_country';
begin
  -- Contas (sem as internas A e I; o banido X só em "banned").
  assert (j -> 'accounts' ->> 'total')::int = 5, 'CA-3: contas = B, C, R, U, N';
  assert (j -> 'accounts' ->> 'created_since')::int = 5, 'CA-3: sem p_since, criadas = total';
  assert (j -> 'accounts' ->> 'with_catches')::int = 4, 'CA-3: com 1+ captura = B, C, R, N';
  assert (j -> 'accounts' ->> 'with_2plus_catches')::int = 3, 'CA-3: com 2+ capturas = B, R, N';
  assert (j -> 'accounts' ->> 'banned')::int = 1, 'CA-3: 1 banido fora da conta';

  -- Capturas (I e X fora) e % marcadas em pesqueiro.
  assert (j -> 'catches' ->> 'total')::int = 8, 'CA-3: capturas = B 2 + C 1 + R 3 + N 2';
  assert (j -> 'catches' ->> 'at_fishery')::int = 2, 'CA-3: marcadas em pesqueiro = B e R';
  assert (j -> 'catches' ->> 'at_fishery_pct')::numeric = 25.0, 'CA-3: 25% em pesqueiro';

  -- Capturas por semana: 12 semanas, da mais antiga para a atual.
  assert j ->> 'weeks' = '12' and jsonb_array_length(w) = 12, 'CA-3: 12 semanas por padrão';
  assert w -> -1 ->> 'week_start' = this_week, 'CA-3: a última semana é a atual (segunda, UTC)';
  assert w -> 0 ->> 'week_start' < w -> -1 ->> 'week_start', 'CA-3: ordem crescente';
  assert (w -> -1 ->> 'catches')::int = 6 and (w -> -1 ->> 'at_fishery')::int = 2,
    'CA-3: semana atual = 6 capturas, 2 em pesqueiro';
  assert (w -> -1 ->> 'new_accounts')::int = 4 and (w -> -1 ->> 'shares')::int = 3,
    'CA-3: semana atual = 4 contas novas e 3 toques';
  assert (select (e ->> 'catches')::int from jsonb_array_elements(w) e where e ->> 'week_start' = old_week) = 2,
    'CA-3: as 2 capturas antigas de R caem na semana delas';
  assert (select sum((e ->> 'catches')::int) from jsonb_array_elements(w) e) = 8,
    'CA-3: a série soma as 8 capturas';
  assert (select sum((e ->> 'new_accounts')::int) from jsonb_array_elements(w) e) = 5,
    'CA-3: a série soma as 5 contas (U entrou há 60 dias)';
  assert jsonb_array_length(public.admin_traction(null, 4) -> 'catches_per_week') = 4,
    'CA-3: p_weeks escolhe o tamanho da série';
  assert (select sum((e ->> 'catches')::int)
          from jsonb_array_elements(public.admin_traction(null, 4) -> 'catches_per_week') e) = 6,
    'CA-3: 4 semanas não pegam as capturas de 40 dias';
  assert jsonb_array_length(public.admin_traction(null, 0) -> 'catches_per_week') = 1
     and jsonb_array_length(public.admin_traction(null, 1000) -> 'catches_per_week') = 52,
    'CA-3: p_weeks fica entre 1 e 52';

  -- Pesqueiros aprovados e Parceiros ativos (qualquer dono; diferença contra a linha de base).
  assert (j -> 'fisheries' ->> 'approved')::int - (base -> 'fisheries' ->> 'approved')::int = 4,
    'CA-3: +4 aprovados (pendente fora)';
  assert (j -> 'fisheries' ->> 'partners_active')::int - (base -> 'fisheries' ->> 'partners_active')::int = 1,
    'CA-3: +1 Parceiro ativo (vencido fora)';
  assert (j -> 'fisheries' ->> 'owned_by_internal')::int - (base -> 'fisheries' ->> 'owned_by_internal')::int = 1,
    'CA-3: +1 aprovado de conta interna';

  -- Toques em compartilhar (I fora) e assinantes Pro (I fora).
  assert (j -> 'shares' ->> 'total')::int = 3, 'CA-3: 3 toques (B 2, C 1)';
  assert (j -> 'shares' ->> 'sharers')::int = 2, 'CA-3: 2 pescadores compartilharam';
  assert (j -> 'shares' ->> 'catches')::int = 3, 'CA-3: 3 capturas compartilhadas';
  assert (j -> 'subscribers' ->> 'pro')::int = 1, 'CA-3: 1 Pro (U); a conta interna Pro fica fora';

  -- Recorte por país: BR, AR, US e sem país, nessa ordem.
  assert jsonb_array_length(k) = 4, 'CA-3: 4 linhas por país';
  assert k -> 0 ->> 'country' = 'BR' and k -> 1 ->> 'country' = 'AR' and k -> 2 ->> 'country' = 'US'
     and jsonb_typeof(k -> 3 -> 'country') = 'null', 'CA-3: ordem BR, AR, US, sem país';
  assert (k -> 0 ->> 'accounts')::int = 2 and (k -> 0 ->> 'with_2plus_catches')::int = 1
     and (k -> 0 ->> 'catches')::int = 3 and (k -> 0 ->> 'at_fishery')::int = 1
     and (k -> 0 ->> 'shares')::int = 3 and (k -> 0 ->> 'pro')::int = 0,
    'CA-3: BR = 2 contas (B, C), 1 com 2+, 3 capturas, 1 em pesqueiro, 3 toques';
  assert (k -> 1 ->> 'accounts')::int = 1 and (k -> 1 ->> 'with_2plus_catches')::int = 1
     and (k -> 1 ->> 'catches')::int = 3 and (k -> 1 ->> 'at_fishery')::int = 1,
    'CA-3: AR = 1 conta com 3 capturas, 1 em pesqueiro';
  assert (k -> 2 ->> 'accounts')::int = 1 and (k -> 2 ->> 'with_2plus_catches')::int = 0
     and (k -> 2 ->> 'catches')::int = 0 and (k -> 2 ->> 'pro')::int = 1,
    'CA-3: US = 1 conta Pro sem captura';
  assert (k -> 3 ->> 'accounts')::int = 1 and (k -> 3 ->> 'with_2plus_catches')::int = 1
     and (k -> 3 ->> 'catches')::int = 2 and (k -> 3 ->> 'fisheries_approved')::int = 0,
    'CA-3: sem país = N com 2 capturas';
  assert (k -> 0 ->> 'fisheries_approved')::int - (kb -> 0 ->> 'fisheries_approved')::int = 2
     and (k -> 1 ->> 'fisheries_approved')::int - (kb -> 1 ->> 'fisheries_approved')::int = 1
     and (k -> 1 ->> 'partners_active')::int - (kb -> 1 ->> 'partners_active')::int = 1
     and (k -> 2 ->> 'fisheries_approved')::int - (kb -> 2 ->> 'fisheries_approved')::int = 1
     and (k -> 2 ->> 'partners_active')::int - (kb -> 2 ->> 'partners_active')::int = 0,
    'CA-3: pesqueiros pelo país do pesqueiro (BR +2, AR +1 Parceiro, US +1)';

  -- Janela p_since (30 dias): as 2 capturas antigas de R saem; R fica com 1.
  assert s ->> 'since' is not null, 'CA-3: devolve a janela usada';
  assert (s -> 'catches' ->> 'total')::int = 6, 'CA-3: 6 capturas nos últimos 30 dias';
  assert (s -> 'catches' ->> 'at_fishery_pct')::numeric = 33.3, 'CA-3: 2 de 6 em pesqueiro = 33,3%';
  assert (s -> 'accounts' ->> 'with_2plus_catches')::int = 2, 'CA-3: com 2+ na janela = B, N';
  assert (s -> 'by_country' -> 1 ->> 'with_2plus_catches')::int = 0, 'CA-3: AR sem 2+ na janela';
  assert (s -> 'accounts' ->> 'total')::int = 5, 'CA-3: total de contas não depende da janela';
  assert (s -> 'accounts' ->> 'created_since')::int = 4, 'CA-3: U (60 dias) fora das criadas na janela';
  assert (s -> 'fisheries' ->> 'approved')::int = (j -> 'fisheries' ->> 'approved')::int,
    'CA-3: pesqueiros são estado atual';
  assert jsonb_typeof(public.admin_traction(now() + interval '1 day') -> 'catches' -> 'at_fishery_pct') = 'null',
    'CA-3: sem capturas na janela, % = null';
end $$;
commit;

-- =====================================================================================
-- CA-4: não-admin que chama admin_traction ou admin_set_user_internal recebe erro
-- =====================================================================================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'b')::text, true);
do $$ begin
  begin
    perform public.admin_traction();
    raise exception 'CA-4: esperava forbidden em admin_traction';
  exception when others then
    if sqlerrm <> 'forbidden' then raise; end if;
  end;
  begin
    perform public.admin_traction(now() - interval '7 days', 4);
    raise exception 'CA-4: esperava forbidden em admin_traction com janela';
  exception when others then
    if sqlerrm <> 'forbidden' then raise; end if;
  end;
  begin
    perform public.admin_set_user_internal(auth.uid(), true);
    raise exception 'CA-4: esperava forbidden em admin_set_user_internal';
  exception when others then
    if sqlerrm <> 'forbidden' then raise; end if;
  end;
end $$;
commit;
do $$ begin
  assert not (select is_internal from public.users where id = 'fa11fa11-0000-0000-0000-000000000002'),
    'CA-4: a tentativa do não-admin não mudou nada';
end $$;

begin;
set local role anon;
do $$ begin
  begin
    perform public.admin_traction();
    raise exception 'CA-4: anon não chama admin_traction';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.admin_set_user_internal('fa11fa11-0000-0000-0000-000000000002', true);
    raise exception 'CA-4: anon não chama admin_set_user_internal';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

-- Devolve as contas dos testes anteriores ao estado original.
update public.users set is_internal = false where id in (select id from t11_preexisting);
drop table t11_preexisting;

\echo 'OK: painel de tração e compartilhamentos'
