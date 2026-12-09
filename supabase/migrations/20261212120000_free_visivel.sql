-- CHG-017 / T-12 (PRD-V1-02 RF-1, D-15, D-17): visibilidade aberta. Aditiva.
-- Toda captura válida aparece para os outros, pagando ou não: sai o filtro `u.plan = 'pro'` do
-- feed, do ranking geral, do ranking do pesqueiro, do perfil público e do aviso de ranking.
-- Continuam valendo: foto obrigatória no ranking, local privado sem lugar/pesqueiro, autor banido
-- ou bloqueado fora (is_hidden_author) e captura com 3+ denúncias fora (D-13).
-- O ranking do pesqueiro deixa de ser do Parceiro: abre em todo pesqueiro aprovado (D-17).
--
-- Compatibilidade com os apps publicados (versões 11 e 16): as RPCs mantêm nome, parâmetros e
-- todas as colunas que o app já lê, na mesma ordem; a única mudança no retorno é a coluna nova
-- `user_plan` NO FIM (selo Pro, T-22). Mudar o tipo de retorno exige drop + create; os grants
-- são refeitos logo abaixo de cada uma (só usuário logado executa).

-- ---------------------------------------------------------------------------------------
-- Feed (comunidade, "Seguindo" e capturas de um pescador no perfil público)
-- ---------------------------------------------------------------------------------------
drop function public.get_feed(integer, timestamptz, boolean, uuid);
create function public.get_feed(
  p_limit integer default 20,
  p_before timestamptz default null,
  p_following boolean default false,
  p_author uuid default null
)
returns table (
  catch_id uuid, user_id uuid, user_name text, user_country text, species_id text,
  size_cm real, weight_kg real, photo_url text, caught_at timestamptz, is_private boolean,
  place text, bait text, like_count bigint, liked_by_me boolean, user_plan text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  return query
    select c.id, c.user_id, u.name, u.country, c.species_id, c.size_cm, c.weight_kg,
           c.photo_url, c.caught_at, c.is_private,
           case when c.is_private then null else c.place end,
           c.bait,
           (select count(*) from public.likes l where l.catch_id = c.id),
           exists (select 1 from public.likes l where l.catch_id = c.id and l.user_id = auth.uid()),
           u.plan
    from public.catches c
    join public.users u on u.id = c.user_id
    where (p_before is null or c.caught_at < p_before)
      and (p_author is null or c.user_id = p_author)
      and (not coalesce(p_following, false) or c.user_id = auth.uid() or exists (
        select 1 from public.follows f where f.follower_id = auth.uid() and f.followee_id = c.user_id
      ))
      and not public.is_hidden_author(c.user_id)
      and (select count(*) from public.reports r where r.catch_id = c.id) < 3
      and not exists (select 1 from public.reports r where r.catch_id = c.id and r.reporter_id = auth.uid())
    order by c.caught_at desc
    limit least(greatest(p_limit, 1), 50);
end;
$$;
revoke execute on function public.get_feed(integer, timestamptz, boolean, uuid) from public, anon;
grant execute on function public.get_feed(integer, timestamptz, boolean, uuid) to authenticated;

-- ---------------------------------------------------------------------------------------
-- Ranking geral (recortes de período, país e espécie)
-- ---------------------------------------------------------------------------------------
drop function public.get_ranking(text, text, text, integer);
create function public.get_ranking(
  p_period text default 'all', p_country text default null, p_species text default null,
  p_limit integer default 50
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
  return query
    select row_number() over (order by c.size_cm desc, c.caught_at asc),
           c.id, c.user_id, u.name, u.country, c.species_id, c.size_cm, c.photo_url, c.caught_at,
           u.plan
    from public.catches c
    join public.users u on u.id = c.user_id
    where c.is_private = false
      and c.photo_url is not null
      and (v_cutoff is null or c.caught_at >= v_cutoff)
      and (p_country is null or u.country = p_country)
      and (p_species is null or c.species_id = p_species)
      and not public.is_hidden_author(c.user_id)
      and (select count(*) from public.reports r where r.catch_id = c.id) < 3
    order by c.size_cm desc, c.caught_at asc
    limit least(greatest(p_limit, 1), 100);
end;
$$;
revoke execute on function public.get_ranking(text, text, text, integer) from public, anon;
grant execute on function public.get_ranking(text, text, text, integer) to authenticated;

-- ---------------------------------------------------------------------------------------
-- Ranking do pesqueiro: todo pesqueiro aprovado, para qualquer usuário logado (D-17)
-- ---------------------------------------------------------------------------------------
drop function public.get_fishery_ranking(uuid, integer);
create function public.get_fishery_ranking(p_id uuid, p_limit integer default 10)
returns table (
  rank_position bigint, catch_id uuid, user_id uuid, user_name text, user_country text,
  species_id text, size_cm real, photo_url text, caught_at timestamptz, user_plan text
)
language plpgsql stable security definer set search_path = '' as $$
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
      and not public.is_hidden_author(c.user_id)
      and (select count(*) from public.reports r where r.catch_id = c.id) < 3
    order by c.size_cm desc, c.caught_at asc
    limit least(greatest(coalesce(p_limit, 10), 1), 50);
end;
$$;
revoke execute on function public.get_fishery_ranking(uuid, integer) from public, anon;
grant execute on function public.get_fishery_ranking(uuid, integer) to authenticated;

-- ---------------------------------------------------------------------------------------
-- Perfil público: de qualquer pescador não banido que não me bloqueou (ou o meu).
-- O tipo de retorno não muda (já tinha `plan`): create or replace mantém os grants.
-- ---------------------------------------------------------------------------------------
create or replace function public.get_public_profile(p_user uuid)
returns table (
  user_id uuid, name text, country text, plan text, catches bigint, species bigint,
  record_cm real, followers bigint, following bigint, i_follow boolean, i_blocked boolean,
  is_me boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  return query
    select u.id, u.name, u.country, u.plan,
           (select count(*) from public.catches c where c.user_id = u.id),
           (select count(distinct c.species_id) from public.catches c where c.user_id = u.id),
           (select max(c.size_cm) from public.catches c
            where c.user_id = u.id and c.photo_url is not null and not c.is_private),
           (select count(*) from public.follows f where f.followee_id = u.id),
           (select count(*) from public.follows f where f.follower_id = u.id),
           exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followee_id = u.id),
           exists (select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = u.id),
           u.id = auth.uid()
    from public.users u
    where u.id = p_user
      and (u.id = auth.uid() or (
        u.banned_at is null
        and not exists (select 1 from public.user_blocks b where b.blocker_id = u.id and b.blocked_id = auth.uid())
      ));
end;
$$;

-- ---------------------------------------------------------------------------------------
-- Aviso "passaram você no ranking do mês" (espécie + país): qualquer plano, como o ranking.
-- O push segue desligado no app (sem Firebase), mas a regra fica coerente com a visibilidade.
-- ---------------------------------------------------------------------------------------
create or replace function public.notify_ranking() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_author public.users%rowtype;
  v_leader uuid;
  v_leader_size real;
  v_locale text;
begin
  if new.is_private or new.photo_url is null then
    return new;
  end if;
  select * into v_author from public.users u where u.id = new.user_id;
  if v_author.country is null then
    return new;
  end if;
  select c.user_id, c.size_cm into v_leader, v_leader_size
  from public.catches c
  join public.users u on u.id = c.user_id
  where c.species_id = new.species_id
    and c.id <> new.id
    and c.is_private = false and c.photo_url is not null
    and u.banned_at is null and u.country = v_author.country
    and c.caught_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc'
    and (select count(*) from public.reports r where r.catch_id = c.id) < 3
  order by c.size_cm desc, c.caught_at asc
  limit 1;
  if v_leader is null or v_leader = new.user_id or new.size_cm <= v_leader_size then
    return new;
  end if;
  select u.locale into v_locale from public.users u where u.id = v_leader;
  perform public.enqueue_notification(
    v_leader, new.user_id, 'ranking', new.species_id, 'fishingdex',
    case v_locale
      when 'es' then v_author.name || ' te superó en el ranking del mes de ' || public.species_label(new.species_id, 'es')
      when 'en' then v_author.name || ' passed you in this month''s ' || public.species_label(new.species_id, 'en') || ' ranking'
      else v_author.name || ' passou você no ranking do mês de ' || public.species_label(new.species_id, 'pt') end,
    jsonb_build_object('url', '/ranking'));
  return new;
end;
$$;
revoke execute on function public.notify_ranking() from public, anon, authenticated;
