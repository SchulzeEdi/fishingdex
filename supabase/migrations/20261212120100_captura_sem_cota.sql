-- CHG-017 / T-13 (PRD-V1-02 RF-2, RNF-1, D-16): captura sem cota mensal + anti-spam. Aditiva.
-- - Sai a cota do Free no servidor (3 por mês + vídeos): ninguém mais recebe `free_limit_reached`.
-- - Entra o anti-spam, que não é cota de monetização: no máximo 20 capturas por usuário (Free ou
--   Pro) nas ÚLTIMAS 24 HORAS, em janela móvel, contadas pela data da captura (que é sempre a do
--   servidor). Decisão do CA-2: janela móvel em vez de "dia corrente no fuso do servidor"
--   porque os pescadores estão em BR, AR e EUA (o "dia" do servidor, em UTC, vira às 21h/22h em
--   Brasília/Buenos Aires e às 19h/20h na costa leste) e porque não deixa estourar 40 em volta da
--   meia-noite. Quem passa do teto recebe `daily_limit_reached`. Apagar captura e registrar de
--   novo libera espaço na janela (aceitável: é anti-spam, não cota).
-- - Vídeo recompensado: os apps 1.0/1.1 (versões 11 e 16) ainda travam a cota NO APARELHO
--   (3 + vídeos do mês contados em `ad_rewards`). Para o vídeo continuar entregando o que promete
--   ("+1 captura") até a 1.2.0, `claim_ad_reward` segue igual para o Free (grava, até 3 por mês,
--   um a cada 30 s, mesmos erros que o app antigo entende); para o Pro devolve 0 em vez de erro.
--   O servidor ignora `ad_rewards` na validação: o vídeo não muda nada no registro.
-- Continuam iguais: banido não registra, espécie do catálogo, tamanho e peso com os tetos por
-- espécie (D-13), data da captura do servidor, foto opcional no registro (o ranking exige foto).

create or replace function public.validate_catch() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_species public.fish_species%rowtype;
  v_last_24h integer;
begin
  -- Usuário logado só registra em nome próprio. Checado aqui, antes de tudo, para `banned` e
  -- `daily_limit_reached` de outra conta não vazarem antes do RLS (que dá o mesmo 42501).
  -- Sem `sub` no JWT (service role, servidor) segue valendo só o RLS/grants, como antes.
  if auth.uid() is not null and new.user_id is distinct from auth.uid() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if exists (select 1 from public.users where id = new.user_id and banned_at is not null) then
    raise exception 'banned' using errcode = 'P0001';
  end if;
  select * into v_species from public.fish_species where id = new.species_id;
  if not found then
    raise exception 'species_not_found' using errcode = 'P0001';
  end if;
  if new.size_cm is null or new.size_cm <= 0 then
    raise exception 'invalid_size' using errcode = 'P0001';
  end if;
  if new.size_cm > v_species.max_plausible_size_cm then
    raise exception 'size_exceeds_max' using errcode = 'P0001';
  end if;
  if new.weight_kg is not null then
    if new.weight_kg <= 0 then
      raise exception 'invalid_weight' using errcode = 'P0001';
    end if;
    if v_species.max_plausible_weight_kg is not null and new.weight_kg > v_species.max_plausible_weight_kg then
      raise exception 'weight_exceeds_max' using errcode = 'P0001';
    end if;
  end if;

  -- Anti-spam (RNF-1): a trava por usuário (até o fim da transação) enfileira registros
  -- simultâneos da mesma conta, para a contagem não furar o teto.
  perform pg_advisory_xact_lock(hashtextextended('fishingdex.catches:' || new.user_id::text, 0));
  select count(*) into v_last_24h
  from public.catches
  where user_id = new.user_id
    and caught_at > now() - interval '24 hours';
  if v_last_24h >= 20 then
    raise exception 'daily_limit_reached' using errcode = 'P0001';
  end if;

  -- A data da captura é a do servidor (não aceita "pesquei ontem" para furar o teto diário).
  new.caught_at := now();
  return new;
end;
$$;

-- Vídeo recompensado só para os apps 11/16 (somem na 1.2.0). Free: igual ao CHG-005 (3 por mês,
-- um a cada 30 s). Pro: 0, sem erro (antes `pro_has_no_limit`).
create or replace function public.claim_ad_reward() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_last timestamptz;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  if (select plan from public.users where id = v_uid) = 'pro' then
    return 0;
  end if;
  if public.month_ad_rewards(v_uid) >= 3 then
    raise exception 'ad_reward_limit' using errcode = 'P0001';
  end if;
  select max(created_at) into v_last from public.ad_rewards where user_id = v_uid;
  if v_last is not null and v_last > now() - interval '30 seconds' then
    raise exception 'ad_reward_too_soon' using errcode = 'P0001';
  end if;
  insert into public.ad_rewards (user_id) values (v_uid);
  return public.month_ad_rewards(v_uid);
end;
$$;
revoke execute on function public.claim_ad_reward() from public, anon;
grant execute on function public.claim_ad_reward() to authenticated;

comment on function public.claim_ad_reward() is
  'CHG-017: só para os apps 1.0/1.1, que contam os vídeos para a cota no aparelho. Sem efeito na validação do servidor. Sai do app na 1.2.0.';
comment on table public.ad_rewards is
  'CHG-017: lida só pelos apps 1.0/1.1 (cota no aparelho); o servidor não usa para validar capturas.';
