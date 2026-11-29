-- Modelo híbrido (CHG-005): Free vê feed e ranking com anúncios; vídeo recompensado dá +1
-- captura no mês (até 3); Pro = sem anúncios e ilimitado. Quem é Free continua sem aparecer
-- para os outros (D-9) — aparecer no feed/ranking é benefício do Pro.

create table public.ad_rewards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index ad_rewards_user_idx on public.ad_rewards (user_id, created_at desc);

alter table public.ad_rewards enable row level security;
create policy "ad_rewards: vê os seus" on public.ad_rewards
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.ad_rewards from anon, authenticated;

-- Capturas extras ganhas com vídeo neste mês (UTC), no máximo 3.
create function public.month_ad_rewards(p_user uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select least(count(*), 3)::integer
  from public.ad_rewards
  where user_id = p_user
    and created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc';
$$;

-- Registra a recompensa do vídeo. Limites no servidor: 3 por mês, uma a cada 30 s, só Free.
create function public.claim_ad_reward() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_last timestamptz;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  if (select plan from public.users where id = v_uid) = 'pro' then
    raise exception 'pro_has_no_limit' using errcode = 'P0001';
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

-- Cota Free = 3 + recompensas do mês.
create or replace function public.validate_catch() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_species public.fish_species%rowtype;
  v_plan text;
  v_month_count integer;
begin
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

  select plan into v_plan from public.users where id = new.user_id;
  if coalesce(v_plan, 'free') = 'free' then
    select count(*) into v_month_count
    from public.catches
    where user_id = new.user_id
      and caught_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc';
    if v_month_count >= 3 + public.month_ad_rewards(new.user_id) then
      raise exception 'free_limit_reached' using errcode = 'P0001';
    end if;
  end if;

  new.caught_at := now();
  return new;
end;
$$;

-- Feed e ranking abertos a todo usuário logado (Free vê com anúncios no app).
create or replace function public.get_feed(p_limit integer default 20, p_before timestamptz default null)
returns table (
  catch_id uuid, user_id uuid, user_name text, user_country text, species_id text,
  size_cm real, weight_kg real, photo_url text, caught_at timestamptz, is_private boolean,
  place text, bait text, like_count bigint, liked_by_me boolean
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
           exists (select 1 from public.likes l where l.catch_id = c.id and l.user_id = auth.uid())
    from public.catches c
    join public.users u on u.id = c.user_id
    where (u.plan = 'pro' or c.user_id = auth.uid())
      and (p_before is null or c.caught_at < p_before)
      and (select count(*) from public.reports r where r.catch_id = c.id) < 3
      and not exists (select 1 from public.reports r where r.catch_id = c.id and r.reporter_id = auth.uid())
    order by c.caught_at desc
    limit least(greatest(p_limit, 1), 50);
end;
$$;

create or replace function public.get_ranking(
  p_period text default 'all', p_country text default null, p_species text default null,
  p_limit integer default 50
)
returns table (
  rank_position bigint, catch_id uuid, user_id uuid, user_name text, user_country text,
  species_id text, size_cm real, photo_url text, caught_at timestamptz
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
           c.id, c.user_id, u.name, u.country, c.species_id, c.size_cm, c.photo_url, c.caught_at
    from public.catches c
    join public.users u on u.id = c.user_id
    where c.is_private = false
      and c.photo_url is not null
      and (u.plan = 'pro' or c.user_id = auth.uid())
      and (v_cutoff is null or c.caught_at >= v_cutoff)
      and (p_country is null or u.country = p_country)
      and (p_species is null or c.species_id = p_species)
      and (select count(*) from public.reports r where r.catch_id = c.id) < 3
    order by c.size_cm desc, c.caught_at asc
    limit least(greatest(p_limit, 1), 100);
end;
$$;

revoke execute on function public.month_ad_rewards(uuid) from public, anon, authenticated;
revoke execute on function public.claim_ad_reward() from public, anon;
grant execute on function public.claim_ad_reward() to authenticated;
