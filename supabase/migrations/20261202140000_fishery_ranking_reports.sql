-- CHG-007 — Ranking por pesqueiro (captura marcada no pesqueiro) e denúncia de pesqueiro.

-- ---------------------------------------------------------------------------------------
-- Captura marcada no pesqueiro
-- ---------------------------------------------------------------------------------------
alter table public.catches
  add column fishery_id uuid references public.fisheries (id) on delete set null;
create index catches_fishery_idx on public.catches (fishery_id, size_cm desc) where fishery_id is not null;

-- Só pesqueiro aprovado; captura privada não revela o lugar (a marcação é retirada).
create function public.validate_catch_fishery() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.fishery_id is null then
    return new;
  end if;
  if new.is_private then
    new.fishery_id := null;
    return new;
  end if;
  if not exists (select 1 from public.fisheries where id = new.fishery_id and status = 'approved') then
    raise exception 'fishery_not_found' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger catches_fishery_check before insert on public.catches
  for each row execute function public.validate_catch_fishery();

-- Ranking do pesqueiro (Parceiro; o dono e o admin veem a prévia no Básico). Mesmas regras do
-- ranking geral: pública, com foto, sem denúncias acima do limite, Free invisível aos outros.
create function public.get_fishery_ranking(p_id uuid, p_limit integer default 10)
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
      and (select count(*) from public.reports r where r.catch_id = c.id) < 3
    order by c.size_cm desc, c.caught_at asc
    limit least(greatest(coalesce(p_limit, 10), 1), 50);
end;
$$;

-- ---------------------------------------------------------------------------------------
-- Denúncia de pesqueiro (política de UGC da Play)
-- ---------------------------------------------------------------------------------------
create table public.fishery_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.users (id) on delete cascade,
  fishery_id uuid not null references public.fisheries (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (reporter_id, fishery_id)
);
create index fishery_reports_fishery_idx on public.fishery_reports (fishery_id);
alter table public.fishery_reports enable row level security;
create policy "fishery_reports: denuncia" on public.fishery_reports
  for insert to authenticated with check (reporter_id = (select auth.uid()));
revoke all on public.fishery_reports from anon;
revoke select, update, delete on public.fishery_reports from authenticated;

-- ---------------------------------------------------------------------------------------
-- Moderação e números com as colunas novas (o tipo de retorno muda: recria)
-- ---------------------------------------------------------------------------------------
drop function public.admin_list_fisheries(text);
create function public.admin_list_fisheries(p_status text default 'pending')
returns table (
  id uuid, name text, kind text, city text, state text, country text, whatsapp text,
  owner_name text, owner_email text, status text, partner_until timestamptz, created_at timestamptz,
  updated_at timestamptz, report_count bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_required' using errcode = 'P0001';
  end if;
  return query
    select f.id, f.name, f.kind, f.city, f.state, f.country, f.whatsapp, u.name, u.email,
           f.status, f.partner_until, f.created_at, f.updated_at,
           (select count(*) from public.fishery_reports r where r.fishery_id = f.id)
    from public.fisheries f
    join public.users u on u.id = f.owner_id
    where p_status is null or f.status = p_status
    -- Denunciados primeiro, depois o que mudou por último.
    order by (select count(*) from public.fishery_reports r where r.fishery_id = f.id) desc, f.updated_at desc
    limit 200;
end;
$$;

drop function public.my_fishery_stats(uuid);
create function public.my_fishery_stats(p_id uuid)
returns table (views bigint, whatsapp bigint, directions bigint, catches bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.fisheries where id = p_id and owner_id = auth.uid())
     and not public.is_admin() then
    raise exception 'not_owner' using errcode = 'P0001';
  end if;
  return query
    select count(*) filter (where e.kind = 'view'),
           count(*) filter (where e.kind = 'whatsapp'),
           count(*) filter (where e.kind = 'directions'),
           (select count(*) from public.catches c
             where c.fishery_id = p_id and c.caught_at >= now() - interval '30 days')
    from public.fishery_events e
    where e.fishery_id = p_id
      and e.day >= ((now() at time zone 'utc')::date - 30);
end;
$$;

-- ---------------------------------------------------------------------------------------
-- Execução
-- ---------------------------------------------------------------------------------------
revoke execute on function public.validate_catch_fishery() from public, anon, authenticated;
revoke execute on function public.get_fishery_ranking(uuid, integer) from public, anon;
revoke execute on function public.admin_list_fisheries(text) from public, anon;
revoke execute on function public.my_fishery_stats(uuid) from public, anon;
grant execute on function public.get_fishery_ranking(uuid, integer) to authenticated;
grant execute on function public.admin_list_fisheries(text) to authenticated;
grant execute on function public.my_fishery_stats(uuid) to authenticated;
