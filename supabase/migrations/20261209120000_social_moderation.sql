-- CHG-011: perfil público, seguir, bloquear e moderação de capturas. Aditiva.

-- ---------------------------------------------------------------------------------------
-- Banimento (admin) e bloqueio entre pescadores (política de UGC)
-- ---------------------------------------------------------------------------------------
alter table public.users add column banned_at timestamptz;

create table public.user_blocks (
  blocker_id uuid not null default auth.uid() references public.users (id) on delete cascade,
  blocked_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.user_blocks enable row level security;
create policy "blocks: vê os seus" on public.user_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));
create policy "blocks: bloqueia" on public.user_blocks
  for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "blocks: desbloqueia" on public.user_blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));
revoke all on public.user_blocks from anon;
revoke update on public.user_blocks from authenticated;

-- Autor que o usuário logado não vê: banido, bloqueado por ele ou que o bloqueou (nunca ele mesmo).
create function public.is_hidden_author(p_author uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_author is distinct from auth.uid() and (
    exists (select 1 from public.users u where u.id = p_author and u.banned_at is not null)
    or exists (
      select 1 from public.user_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = p_author)
         or (b.blocker_id = p_author and b.blocked_id = auth.uid())
    )
  );
$$;

-- Banido não registra captura (o resto das regras do registro continua igual).
create or replace function public.validate_catch() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_species public.fish_species%rowtype;
  v_plan text;
  v_month_count integer;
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

-- ---------------------------------------------------------------------------------------
-- Feed: comunidade ou "Seguindo", e capturas de um pescador (perfil público)
-- ---------------------------------------------------------------------------------------
drop function public.get_feed(integer, timestamptz);
create function public.get_feed(
  p_limit integer default 20,
  p_before timestamptz default null,
  p_following boolean default false,
  p_author uuid default null
)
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
      and not public.is_hidden_author(c.user_id)
      and (select count(*) from public.reports r where r.catch_id = c.id) < 3
    order by c.size_cm desc, c.caught_at asc
    limit least(greatest(p_limit, 1), 100);
end;
$$;

create or replace function public.get_fishery_ranking(p_id uuid, p_limit integer default 10)
returns table (
  rank_position bigint, catch_id uuid, user_id uuid, user_name text, user_country text,
  species_id text, size_cm real, photo_url text, caught_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.fisheries f
    where f.id = p_id
      and f.status = 'approved'
      and (coalesce(f.partner_until > now(), false) or f.owner_id = auth.uid() or public.is_admin())
  ) then
    return;
  end if;
  return query
    select row_number() over (order by c.size_cm desc, c.caught_at asc),
           c.id, c.user_id, u.name, u.country, c.species_id, c.size_cm, c.photo_url, c.caught_at
    from public.catches c
    join public.users u on u.id = c.user_id
    where c.fishery_id = p_id
      and c.is_private = false
      and c.photo_url is not null
      and (u.plan = 'pro' or c.user_id = auth.uid())
      and not public.is_hidden_author(c.user_id)
      and (select count(*) from public.reports r where r.catch_id = c.id) < 3
    order by c.size_cm desc, c.caught_at asc
    limit least(greatest(coalesce(p_limit, 10), 1), 50);
end;
$$;

-- Perfil público: só de quem aparece para os outros (Pro, não banido, não me bloqueou) ou o meu.
create function public.get_public_profile(p_user uuid)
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
        u.plan = 'pro' and u.banned_at is null
        and not exists (select 1 from public.user_blocks b where b.blocker_id = u.id and b.blocked_id = auth.uid())
      ));
end;
$$;

-- ---------------------------------------------------------------------------------------
-- Moderação de capturas (admin)
-- ---------------------------------------------------------------------------------------
create function public.admin_list_reported_catches()
returns table (
  catch_id uuid, user_id uuid, user_name text, user_banned boolean, species_id text,
  size_cm real, photo_url text, caught_at timestamptz, report_count bigint, reasons text,
  last_report_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;
  return query
    select c.id, c.user_id, u.name, u.banned_at is not null, c.species_id, c.size_cm, c.photo_url,
           c.caught_at, r.n, r.reasons, r.last_at
    from public.catches c
    join public.users u on u.id = c.user_id
    join lateral (
      select count(*) as n, string_agg(x.reason, ' · ' order by x.created_at) as reasons,
             max(x.created_at) as last_at
      from public.reports x where x.catch_id = c.id
    ) r on r.n > 0
    order by r.n desc, r.last_at desc
    limit 100;
end;
$$;

-- Apaga a captura denunciada e devolve a URL da foto (o app apaga o arquivo no Storage).
create function public.admin_delete_catch(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_photo text;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;
  delete from public.catches where id = p_id returning photo_url into v_photo;
  return v_photo;
end;
$$;

-- Denúncia sem fundamento: a captura volta ao feed e ao ranking.
create function public.admin_dismiss_catch_reports(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;
  delete from public.reports where catch_id = p_id;
end;
$$;

create function public.admin_set_user_banned(p_user uuid, p_banned boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;
  if p_user = auth.uid() then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;
  update public.users set banned_at = case when p_banned then coalesce(banned_at, now()) end
  where id = p_user;
end;
$$;

-- Admin apaga a foto de qualquer captura (moderação).
create policy "catch-photos: admin apaga" on storage.objects
  for delete to authenticated
  using (bucket_id = 'catch-photos' and public.is_admin());

revoke execute on function public.is_hidden_author(uuid) from public, anon, authenticated;
revoke execute on function public.get_feed(integer, timestamptz, boolean, uuid) from public, anon;
revoke execute on function public.get_public_profile(uuid) from public, anon;
revoke execute on function public.admin_list_reported_catches() from public, anon;
revoke execute on function public.admin_delete_catch(uuid) from public, anon;
revoke execute on function public.admin_dismiss_catch_reports(uuid) from public, anon;
revoke execute on function public.admin_set_user_banned(uuid, boolean) from public, anon;
grant execute on function public.get_feed(integer, timestamptz, boolean, uuid) to authenticated;
grant execute on function public.get_public_profile(uuid) to authenticated;
grant execute on function public.admin_list_reported_catches() to authenticated;
grant execute on function public.admin_delete_catch(uuid) to authenticated;
grant execute on function public.admin_dismiss_catch_reports(uuid) to authenticated;
grant execute on function public.admin_set_user_banned(uuid, boolean) to authenticated;
