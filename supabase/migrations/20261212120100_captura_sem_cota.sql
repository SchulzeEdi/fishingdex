-- CHG-017 / T-13 (PRD-V1-02 RF-2, RNF-1, D-16): captura sem cota mensal + anti-spam. Aditiva.
-- - Sai a cota do Free (3 por mês + vídeos): ninguém mais recebe `free_limit_reached`.
-- - Entra o anti-spam, que não é cota de monetização: no máximo 20 capturas por usuário (Free ou
--   Pro) nas ÚLTIMAS 24 HORAS, em janela móvel, contadas pela data da captura (que é sempre a do
--   servidor). Decisão do CA-2: janela móvel em vez de "dia corrente no fuso do servidor"
--   porque os pescadores estão em BR, AR e EUA (o "dia" do servidor, em UTC, vira às 21h/22h em
--   Brasília/Buenos Aires e às 19h/20h na costa leste) e porque não deixa estourar 40 em volta da
--   meia-noite. Quem passa do teto recebe `daily_limit_reached`.
-- - O vídeo recompensado acaba: `claim_ad_reward` continua existindo para os apps 1.0/1.1, que
--   ainda chamam, e responde sem erro, mas não grava nada e não muda nada. A tabela `ad_rewards`
--   e a função `month_ad_rewards` ficam sem uso (não são apagadas: migration aditiva).
-- Continuam iguais: banido não registra, espécie do catálogo, tamanho e peso com os tetos por
-- espécie (D-13), data da captura do servidor, foto opcional no registro (o ranking exige foto).

create or replace function public.validate_catch() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_species public.fish_species%rowtype;
  v_last_24h integer;
begin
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

create or replace function public.claim_ad_reward() returns integer
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  return 0;
end;
$$;
revoke execute on function public.claim_ad_reward() from public, anon;
grant execute on function public.claim_ad_reward() to authenticated;

comment on function public.claim_ad_reward() is
  'Sem efeito desde o CHG-017 (fim do vídeo recompensado): responde 0, sem erro, para os apps 1.0/1.1.';
comment on function public.month_ad_rewards(uuid) is 'Sem uso desde o CHG-017 (captura sem cota).';
comment on table public.ad_rewards is 'Sem uso desde o CHG-017 (fim do vídeo recompensado); mantida por ser migration aditiva.';
