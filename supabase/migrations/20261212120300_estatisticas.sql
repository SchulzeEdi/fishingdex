-- T-20 (PRD-V1-02 · RF-5 · D-19 · RNF-4) — Estatísticas do pescador (Pro). Aditiva: só cria a
-- função my_catch_stats; nenhuma tabela ou RPC existente muda (apps 11/16 seguem iguais).
--
-- Isolamento (CA-2): a função não recebe usuário. O filtro é sempre c.user_id = auth.uid(), então
-- não existe como pedir as capturas de outro. É security definer só para ler o nome do pesqueiro
-- marcado: pela tabela, o usuário só lê os pesqueiros de que é dono (policy "fisheries: dono lê os
-- seus", owner_id = auth.uid(), de 20261202120000_fisheries_marketplace.sql, que substituiu a
-- antiga "listing_active or owner_id = auth.uid()"; a busca pública passa por RPC). Mesmo com a
-- regra antiga o definer seria preciso, para pesqueiro aprovado de outro dono sem listagem ativa.
--
-- Plano: só Pro (D-19). Free recebe pro_required e o app mostra a prévia de exemplo (CA-4).
-- O mínimo de 5 capturas (CA-3) é do app: a função devolve "total" para ele decidir.
--
-- Formato (jsonb):
-- {
--   "total": 12,                      -- todas as capturas do usuário
--   "tz": "America/Sao_Paulo",        -- fuso usado na faixa de horário e no mês
--   "by_species": [Item],             -- até 50
--   "by_bait":    [Item],             -- isca (bait), até 10
--   "by_rod":     [Item],             -- vara (rod), até 10
--   "by_reel":    [Item],             -- molinete/carretilha (reel), até 10
--   "by_line":    [Item],             -- linha (line), até 10
--   "by_hour":    [Item],             -- faixa de horário, só as que têm captura (no máximo 6)
--   "by_fishery": [Item],             -- pesqueiro marcado, até 10
--   "by_month":   [{ "month": "2026-11", "count": 3, "best_cm": 45 }]
--                                     -- sempre 12 meses (o atual e os 11 anteriores), do mais
--                                     -- antigo ao atual, com zero nos meses sem captura;
--                                     -- best_cm = null quando count = 0
-- }
-- Item = {
--   "key":   espécie (id do catálogo) | texto normalizado (minúsculas, sem espaços nas pontas) de
--            isca/vara/molinete/linha | faixa de horário | id do pesqueiro,
--   "label": como o pescador escreveu (a grafia mais usada no grupo) | nome do pesqueiro |
--            null em espécie e horário (o app traduz pela key),
--   "count": capturas no grupo,
--   "best_cm", "best_kg", "best_species", "best_catch_id": o maior peixe do grupo (maior tamanho;
--            empate = o mais pesado, depois o mais antigo); best_kg pode ser null
-- }
-- Ordem dos itens: mais capturas primeiro; empate = maior peixe, depois a key.
-- Campo vazio (sem isca, sem vara...) fica fora daquele grupo; "total" conta todas as capturas.
-- Captura com local privado nunca entra em by_fishery: os gatilhos de registro e edição já tiram a
-- marcação do pesqueiro, e a função filtra de novo (not is_private) para não depender só deles.
--
-- Faixas de horário (hora local, blocos de 4 h): late 0–3h · dawn 4–7h · morning 8–11h ·
-- afternoon 12–15h · dusk 16–19h · night 20–23h.
--
-- Fuso: caught_at é timestamptz (instante, guardado em UTC). Hora e mês são calculados no fuso
-- IANA que o app manda em p_tz (o do aparelho, ex. 'America/Sao_Paulo'). Sem p_tz, ou com um
-- valor que não seja nome IANA válido, vale o fuso padrão do país do perfil (BR
-- America/Sao_Paulo, AR America/Argentina/Buenos_Aires, US America/New_York) e, sem país, UTC.
-- O fuso usado volta em "tz".

create or replace function public.my_catch_stats(p_tz text default null)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_tz text := nullif(btrim(p_tz), '');
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  if public.caller_plan() <> 'pro' then
    raise exception 'pro_required' using errcode = 'P0001';
  end if;

  -- Só nome IANA ("Area/Cidade", "UTC"): recusa offsets POSIX como "+03" ou "UTC+3", que o
  -- Postgres aceitaria com o sinal invertido.
  if v_tz is not null
     and (char_length(v_tz) > 64 or v_tz !~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){0,2}$') then
    v_tz := null;
  end if;
  if v_tz is not null then
    begin
      perform now() at time zone v_tz;
    exception when invalid_parameter_value then
      v_tz := null;
    end;
  end if;
  if v_tz is null then
    v_tz := case (select u.country from public.users u where u.id = v_uid)
      when 'BR' then 'America/Sao_Paulo'
      when 'AR' then 'America/Argentina/Buenos_Aires'
      when 'US' then 'America/New_York'
      else 'UTC'
    end;
  end if;

  with mine as (
    select c.id, c.species_id, c.size_cm, c.weight_kg, c.caught_at, c.fishery_id, c.is_private,
           c.caught_at at time zone v_tz as local_at,
           nullif(btrim(c.bait), '') as bait,
           nullif(btrim(c.rod), '') as rod,
           nullif(btrim(c.reel), '') as reel,
           nullif(btrim(c.line), '') as line
    from public.catches c
    where c.user_id = v_uid
  ),
  -- Uma linha por (grupo, captura): a mesma captura conta em cada dimensão.
  facts as (
    select 'species'::text as dim, m.species_id as k, null::text as label, m.id from mine m
    union all
    select 'bait', lower(m.bait), m.bait, m.id from mine m where m.bait is not null
    union all
    select 'rod', lower(m.rod), m.rod, m.id from mine m where m.rod is not null
    union all
    select 'reel', lower(m.reel), m.reel, m.id from mine m where m.reel is not null
    union all
    select 'line', lower(m.line), m.line, m.id from mine m where m.line is not null
    union all
    select 'hour',
           (array['late', 'dawn', 'morning', 'afternoon', 'dusk', 'night'])
             [floor(extract(hour from m.local_at) / 4)::int + 1],
           null, m.id
    from mine m
    union all
    select 'fishery', m.fishery_id::text, f.name, m.id
    from mine m
    join public.fisheries f on f.id = m.fishery_id
    where not m.is_private
  ),
  groups as (
    select x.dim, x.k,
           mode() within group (order by x.label) as label,
           count(*) as n,
           (array_agg(b.id order by b.size_cm desc, b.weight_kg desc nulls last, b.caught_at asc))[1]
             as best_id
    from facts x
    join mine b on b.id = x.id
    group by x.dim, x.k
  ),
  items as (
    select g.dim,
           row_number() over (partition by g.dim order by g.n desc, b.size_cm desc, g.k) as pos,
           jsonb_build_object(
             'key', g.k,
             'label', g.label,
             'count', g.n,
             'best_cm', b.size_cm,
             'best_kg', b.weight_kg,
             'best_species', b.species_id,
             'best_catch_id', b.id
           ) as item
    from groups g
    join mine b on b.id = g.best_id
  ),
  months as (
    select gs as month_start
    from generate_series(
      date_trunc('month', now() at time zone v_tz) - interval '11 months',
      date_trunc('month', now() at time zone v_tz),
      interval '1 month'
    ) as gs
  ),
  by_month as (
    select mo.month_start, count(m.id) as n, max(m.size_cm) as best_cm
    from months mo
    left join mine m on date_trunc('month', m.local_at) = mo.month_start
    group by mo.month_start
  )
  select jsonb_build_object(
    'total', (select count(*) from mine),
    'tz', v_tz,
    'by_species', coalesce((select jsonb_agg(i.item order by i.pos) from items i
                            where i.dim = 'species' and i.pos <= 50), '[]'::jsonb),
    'by_bait', coalesce((select jsonb_agg(i.item order by i.pos) from items i
                         where i.dim = 'bait' and i.pos <= 10), '[]'::jsonb),
    'by_rod', coalesce((select jsonb_agg(i.item order by i.pos) from items i
                        where i.dim = 'rod' and i.pos <= 10), '[]'::jsonb),
    'by_reel', coalesce((select jsonb_agg(i.item order by i.pos) from items i
                         where i.dim = 'reel' and i.pos <= 10), '[]'::jsonb),
    'by_line', coalesce((select jsonb_agg(i.item order by i.pos) from items i
                         where i.dim = 'line' and i.pos <= 10), '[]'::jsonb),
    'by_hour', coalesce((select jsonb_agg(i.item order by i.pos) from items i
                         where i.dim = 'hour'), '[]'::jsonb),
    'by_fishery', coalesce((select jsonb_agg(i.item order by i.pos) from items i
                            where i.dim = 'fishery' and i.pos <= 10), '[]'::jsonb),
    'by_month', (select jsonb_agg(
                          jsonb_build_object(
                            'month', to_char(bm.month_start, 'YYYY-MM'),
                            'count', bm.n,
                            'best_cm', bm.best_cm
                          ) order by bm.month_start)
                 from by_month bm)
  ) into v_result;

  return v_result;
end;
$$;

comment on function public.my_catch_stats(text) is
  'T-20: estatísticas do próprio pescador (Pro). Só capturas de auth.uid(); formato no cabeçalho da migration 20261212120300_estatisticas.sql.';

revoke execute on function public.my_catch_stats(text) from public, anon;
grant execute on function public.my_catch_stats(text) to authenticated;
