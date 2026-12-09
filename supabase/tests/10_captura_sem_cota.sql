-- Testes da captura sem cota + anti-spam de 20 por dia (CHG-017 / T-13: PRD-V1-02 RF-2, RNF-1,
-- D-16). Roda depois do shim + migrations (e dos testes anteriores). Falha = exceção.
-- Regra do teto (CA-2): no máximo 20 capturas nas ÚLTIMAS 24 HORAS (janela móvel), Free ou Pro.
-- F = Free (BR), D = Free que chega ao teto diário, Q = Pro que chega ao teto, X = banido,
-- Y = conta sem capturas (alvo do "registrar em nome de outro": o RLS é checado depois do trigger).
\set ON_ERROR_STOP 1
\set f 'ea10ea10-0000-0000-0000-000000000001'
\set d 'ea10ea10-0000-0000-0000-000000000002'
\set q 'ea10ea10-0000-0000-0000-000000000003'
\set x 'ea10ea10-0000-0000-0000-000000000004'
\set y 'ea10ea10-0000-0000-0000-000000000005'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'f', 'f10@test.dev', '{"name":"Flavio","country":"BR"}'),
  (:'d', 'd10@test.dev', '{"name":"Diana","country":"BR"}'),
  (:'q', 'q10@test.dev', '{"name":"Quirino","country":"US"}'),
  (:'x', 'x10@test.dev', '{"name":"Xisto","country":"BR"}'),
  (:'y', 'y10@test.dev', '{"name":"Yara","country":"BR"}');
update public.users set plan = 'pro' where id = :'q';

-- ===================== CA-1: Free com 3 capturas no mês registra mais =====================
insert into public.catches (user_id, species_id, size_cm) values
  (:'f', 'tilapia', 30), (:'f', 'traira', 35), (:'f', 'dourado', 45);

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'f')::text, true);
-- 4ª e 5ª do mês, sem vídeo nenhum: o servidor aceita
insert into public.catches (species_id, size_cm) values ('pacu', 40);
insert into public.catches (species_id, size_cm) values ('tilapia', 32);
do $$ begin
  assert (select count(*) from public.catches
          where caught_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc') = 5,
    'CA-1: Free com 3 capturas no mês registra a 4ª e a 5ª (sem free_limit_reached)';
  assert (select count(*) from public.ad_rewards) = 0, 'CA-1: sem nenhum vídeo assistido';
end $$;
commit;

-- ===================== CA-2: teto de 20 nas últimas 24 h (Free e Pro) =====================
-- 20 capturas de cada um agora (sem foto: não mexem em ranking nem em aviso)
insert into public.catches (user_id, species_id, size_cm)
select :'d'::uuid, 'tilapia', 20 + g from generate_series(1, 20) g;
insert into public.catches (user_id, species_id, size_cm)
select :'q'::uuid, 'tilapia', 20 + g from generate_series(1, 20) g;

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'d')::text, true);
do $$ begin
  assert (select count(*) from public.catches) = 20, 'CA-2: D tem 20 capturas';
  begin
    insert into public.catches (species_id, size_cm) values ('tilapia', 30);
    raise exception 'CA-2: esperava daily_limit_reached na 21ª do Free';
  exception when others then
    if sqlerrm <> 'daily_limit_reached' then raise; end if;
  end;
  -- editar não é registrar: o teto não vale para a edição
  update public.catches set size_cm = 41
  where id = (select id from public.catches order by size_cm limit 1);
  assert (select count(*) from public.catches where size_cm = 41) = 1, 'CA-2: editar continua liberado no teto';
end $$;
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'q')::text, true);
do $$ begin
  begin
    insert into public.catches (species_id, size_cm, photo_url) values ('tilapia', 30, 'https://x/q10.jpg');
    raise exception 'CA-2: esperava daily_limit_reached na 21ª do Pro';
  exception when others then
    if sqlerrm <> 'daily_limit_reached' then raise; end if;
  end;
  assert (select count(*) from public.catches) = 20, 'CA-2: a 21ª do Pro não foi gravada';
end $$;
commit;

-- Janela móvel: 23 h atrás ainda conta (mesmo que já seja "ontem")...
update public.catches set caught_at = now() - interval '23 hours' where user_id = :'d';
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'d')::text, true);
do $$ begin
  begin
    insert into public.catches (species_id, size_cm) values ('tilapia', 30);
    raise exception 'CA-2: esperava daily_limit_reached com as 20 de 23 h atrás';
  exception when others then
    if sqlerrm <> 'daily_limit_reached' then raise; end if;
  end;
end $$;
commit;

-- ...e 25 h atrás já não conta: volta a registrar
update public.catches set caught_at = now() - interval '25 hours' where user_id = :'d';
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'d')::text, true);
insert into public.catches (species_id, size_cm) values ('tilapia', 30);
do $$ begin
  assert (select count(*) from public.catches) = 21, 'CA-2: fora da janela de 24 h, registra de novo';
  assert (select count(*) from public.catches where caught_at > now() - interval '24 hours') = 1,
    'CA-2: só a nova conta na janela';
end $$;
commit;

-- ===================== CA-3: claim_ad_reward responde sem erro e sem efeito =====================
-- Uma recompensa antiga de F e uma de Q (de antes do CHG-017) para conferir o RLS da tabela.
insert into public.ad_rewards (user_id, created_at) values
  (:'f', now() - interval '2 days'), (:'q', now() - interval '2 days');

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'f')::text, true);
do $$ begin
  -- Free: antes dava +1 e travava em "too_soon"/"limit"; agora responde 0 sempre, sem erro
  assert public.claim_ad_reward() = 0, 'CA-3: claim_ad_reward responde sem erro (Free)';
  assert public.claim_ad_reward() = 0, 'CA-3: chamar de novo em seguida não dá ad_reward_too_soon';
  assert public.claim_ad_reward() = 0, 'CA-3: 3ª chamada sem erro';
  assert public.claim_ad_reward() = 0, 'CA-3: 4ª chamada não dá ad_reward_limit';
  assert (select count(*) from public.ad_rewards) = 1, 'CA-3: nada gravado (F só vê a recompensa antiga dela)';
  begin
    insert into public.ad_rewards (user_id) values (auth.uid());
    raise exception 'CA-3: esperava bloqueio de insert direto em ad_rewards';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'q')::text, true);
do $$ begin
  assert public.claim_ad_reward() = 0, 'CA-3: claim_ad_reward responde sem erro também para o Pro (sem pro_has_no_limit)';
end $$;
commit;

-- O vídeo não dá captura extra: D (no teto de novo) continua barrado depois de "assistir"
insert into public.catches (user_id, species_id, size_cm)
select :'d'::uuid, 'traira', 20 + g from generate_series(1, 19) g;
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'d')::text, true);
do $$ begin
  assert public.claim_ad_reward() = 0, 'CA-3: claim de D sem erro';
  begin
    insert into public.catches (species_id, size_cm) values ('traira', 30);
    raise exception 'CA-3: o vídeo não pode liberar captura além do teto';
  exception when others then
    if sqlerrm <> 'daily_limit_reached' then raise; end if;
  end;
end $$;
commit;

do $$ begin
  assert (select count(*) from public.ad_rewards where user_id in (
            'ea10ea10-0000-0000-0000-000000000001', 'ea10ea10-0000-0000-0000-000000000002',
            'ea10ea10-0000-0000-0000-000000000003')) = 2,
    'CA-3: claim_ad_reward não grava em ad_rewards';
  -- ad_rewards e month_ad_rewards ficam sem uso (e continuam existindo: migration aditiva)
  assert position('month_ad_rewards' in pg_get_functiondef('public.validate_catch()'::regprocedure)) = 0,
    'CA-3: validate_catch não usa mais month_ad_rewards';
  assert position('ad_rewards' in pg_get_functiondef('public.claim_ad_reward()'::regprocedure)) = 0,
    'CA-3: claim_ad_reward não usa mais ad_rewards';
  assert to_regprocedure('public.month_ad_rewards(uuid)') is not null, 'CA-3: month_ad_rewards continua existindo';
  assert to_regclass('public.ad_rewards') is not null, 'CA-3: ad_rewards continua existindo';
  assert has_function_privilege('authenticated', 'public.claim_ad_reward()', 'execute'),
    'CA-3: logado continua executando claim_ad_reward';
  assert not has_function_privilege('anon', 'public.claim_ad_reward()', 'execute'),
    'CA-3: anon continua sem executar claim_ad_reward';
end $$;

-- ===================== CA-4: as demais validações seguem iguais =====================
update public.users set banned_at = now() where id = :'x';

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'x')::text, true);
do $$ begin
  begin
    insert into public.catches (species_id, size_cm) values ('tilapia', 20);
    raise exception 'CA-4: esperava banned';
  exception when others then
    if sqlerrm <> 'banned' then raise; end if;
  end;
end $$;
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'f')::text, true);
do $$
declare v_id uuid;
begin
  -- tetos por espécie (D-13) e formato
  begin
    insert into public.catches (species_id, size_cm) values ('tilapia', 61);
    raise exception 'CA-4: esperava size_exceeds_max';
  exception when others then
    if sqlerrm <> 'size_exceeds_max' then raise; end if;
  end;
  begin
    insert into public.catches (species_id, size_cm, weight_kg) values ('tilapia', 30, 5.5);
    raise exception 'CA-4: esperava weight_exceeds_max';
  exception when others then
    if sqlerrm <> 'weight_exceeds_max' then raise; end if;
  end;
  begin
    insert into public.catches (species_id, size_cm) values ('tilapia', 0);
    raise exception 'CA-4: esperava invalid_size';
  exception when others then
    if sqlerrm <> 'invalid_size' then raise; end if;
  end;
  begin
    insert into public.catches (species_id, size_cm, weight_kg) values ('tilapia', 30, 0);
    raise exception 'CA-4: esperava invalid_weight';
  exception when others then
    if sqlerrm <> 'invalid_weight' then raise; end if;
  end;
  begin
    insert into public.catches (species_id, size_cm) values ('nao-existe', 30);
    raise exception 'CA-4: esperava species_not_found';
  exception when others then
    if sqlerrm <> 'species_not_found' then raise; end if;
  end;
  -- não registra em nome de outro
  begin
    insert into public.catches (user_id, species_id, size_cm) values ('ea10ea10-0000-0000-0000-000000000005', 'tilapia', 30);
    raise exception 'CA-4: esperava violação de RLS';
  exception when insufficient_privilege then null;
  end;

  -- data da captura é a do servidor
  insert into public.catches (species_id, size_cm, caught_at) values ('tilapia', 33, now() - interval '30 days')
  returning id into v_id;
  assert (select caught_at from public.catches where id = v_id) = now(), 'CA-4: data da captura é a do servidor';

  -- foto: opcional no registro, mas sem foto não entra no ranking; com foto entra
  assert not exists (select 1 from public.get_ranking('all', null, 'tilapia', 100) where catch_id = v_id),
    'CA-4: captura sem foto fica fora do ranking';
  insert into public.catches (species_id, size_cm, photo_url) values ('tilapia', 34, 'https://x/f10.jpg')
  returning id into v_id;
  assert exists (select 1 from public.get_ranking('all', null, 'tilapia', 100) where catch_id = v_id),
    'CA-4: captura com foto entra no ranking';
end $$;
commit;

\echo 'OK: captura sem cota e anti-spam de 20 por dia (CHG-017)'
