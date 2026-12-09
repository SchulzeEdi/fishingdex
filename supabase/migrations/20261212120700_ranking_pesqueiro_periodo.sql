-- PRD-V1-02 / T-18 (RF-3, D-17): recorte de período no ranking do pesqueiro. Aditiva.
-- A ficha de todo pesqueiro aprovado mostra o ranking com os recortes mês (padrão na tela),
-- ano e sempre — os mesmos do ranking geral (`get_ranking`, calendário em UTC).
--
-- Compatibilidade com os apps publicados (versões 11 e 16), que chamam
-- `get_fishery_ranking(p_id, p_limit)` sem período:
-- - parâmetro novo `p_period` NO FIM e com default 'all' (sempre) = comportamento antigo;
-- - drop + create (não um overload): fica UMA função com esse nome, e o PostgREST resolve a
--   chamada antiga (por nome de parâmetros: p_id, p_limit) e a nova (com p_period) para ela;
-- - mesmas colunas, na mesma ordem, com `user_plan` no fim (T-12); mesma regra de visibilidade;
--   grants refeitos logo abaixo (só usuário logado executa); security definer + search_path ''.
-- Valor de período desconhecido ou nulo vale como 'all', igual ao `get_ranking`.

drop function public.get_fishery_ranking(uuid, integer);
create function public.get_fishery_ranking(
  p_id uuid, p_limit integer default 10, p_period text default 'all'
)
returns table (
  rank_position bigint, catch_id uuid, user_id uuid, user_name text, user_country text,
  species_id text, size_cm real, photo_url text, caught_at timestamptz, user_plan text
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_cutoff timestamptz := case p_period
    when 'month' then date_trunc('month', now() at time zone 'utc') at time zone 'utc'
    when 'year' then date_trunc('year', now() at time zone 'utc') at time zone 'utc'
    else null end;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  -- Pesqueiro em análise, recusado ou inexistente continua sem ranking (nem para o dono).
  if not exists (select 1 from public.fisheries f where f.id = p_id and f.status = 'approved') then
    return;
  end if;
  return query
    select row_number() over (order by c.size_cm desc, c.caught_at asc),
           c.id, c.user_id, u.name, u.country, c.species_id, c.size_cm, c.photo_url, c.caught_at,
           u.plan
    from public.catches c
    join public.users u on u.id = c.user_id
    where c.fishery_id = p_id
      and c.is_private = false
      and c.photo_url is not null
      and (v_cutoff is null or c.caught_at >= v_cutoff)
      and not public.is_hidden_author(c.user_id)
      and (select count(*) from public.reports r where r.catch_id = c.id) < 3
    order by c.size_cm desc, c.caught_at asc
    limit least(greatest(coalesce(p_limit, 10), 1), 50);
end;
$$;
revoke execute on function public.get_fishery_ranking(uuid, integer, text) from public, anon;
grant execute on function public.get_fishery_ranking(uuid, integer, text) to authenticated;
