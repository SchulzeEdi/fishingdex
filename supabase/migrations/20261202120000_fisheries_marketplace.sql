-- CHG-006 — Pesqueiros (pesque-pague, pesca esportiva e camping), lado B2B do marketplace.
-- Plano Básico (grátis, moderado) e Parceiro (pago, ativado só pelo servidor). A leitura pública
-- passa pelas funções search_fisheries/get_fishery, que cortam os campos do Parceiro para quem é
-- Básico. Corrige a policy antiga que deixava o dono ativar a própria listagem sem pagar.

-- ---------------------------------------------------------------------------------------
-- Campos do cadastro, moderação e plano
-- ---------------------------------------------------------------------------------------
alter table public.fisheries
  add column kind text not null default 'both' check (kind in ('sport', 'harvest', 'both')),
  add column city text check (char_length(city) <= 60),
  add column state text check (char_length(state) <= 40),
  add column country text not null default 'BR' check (country in ('BR', 'AR', 'US')),
  add column address text check (char_length(address) <= 120),
  add column currency text not null default 'BRL' check (currency in ('BRL', 'USD', 'ARS')),
  add column entry_price numeric(10, 2) check (entry_price >= 0),
  add column price_per_kg numeric(10, 2) check (price_per_kg >= 0),
  add column camping boolean not null default false,
  add column camping_price numeric(10, 2) check (camping_price >= 0),
  add column amenities text[] not null default '{}',
  add column opening_hours text check (char_length(opening_hours) <= 120),
  add column instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  add column status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  add column partner_until timestamptz,
  add column updated_at timestamptz not null default now();

-- Colunas antigas: NOT VALID não reprova linhas que já existam; vale para tudo que entrar.
alter table public.fisheries
  add constraint fisheries_name_len check (char_length(name) between 2 and 80) not valid,
  add constraint fisheries_description_len check (char_length(description) <= 600) not valid,
  add constraint fisheries_whatsapp_fmt check (whatsapp ~ '^[0-9]{10,15}$') not valid,
  add constraint fisheries_lat_range check (lat between -90 and 90) not valid,
  add constraint fisheries_lng_range check (lng between -180 and 180) not valid,
  add constraint fisheries_photos_max check (cardinality(photos) <= 6) not valid,
  add constraint fisheries_species_max check (cardinality(species) <= 40) not valid,
  add constraint fisheries_amenities_known check (
    amenities <@ array[
      'restaurant', 'snack_bar', 'restroom', 'parking', 'equipment_rental', 'bait_shop',
      'lodging', 'night_fishing', 'kids_area', 'accessible'
    ]::text[]
  ) not valid;

-- Fotos só do Storage deste projeto (o teste local troca o host).
insert into public.app_settings (key, value)
values ('storage_host', '"mfikwhzvkwdthfraghad.supabase.co"')
on conflict (key) do nothing;

create index fisheries_owner_idx on public.fisheries (owner_id);
create index fisheries_status_idx on public.fisheries (status);

-- Admin (moderação e plano Parceiro): fora do alcance do app.
create table public.admins (
  user_id uuid primary key references public.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Validação (autoridade) e campos que só o servidor controla.
create function public.validate_fishery() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_host text := (select value #>> '{}' from public.app_settings where key = 'storage_host');
  v_photo_url text := '^https://' || replace(coalesce(v_host, 'invalid.host'), '.', '\.')
    || '/storage/v1/object/public/fishery-photos/' || new.owner_id::text || '/[A-Za-z0-9._-]+$';
begin
  new.name := trim(new.name);
  new.species := coalesce(array(select distinct s from unnest(new.species) as s order by s), '{}');
  if exists (
    select 1 from unnest(new.species) as s
    where not exists (select 1 from public.fish_species f where f.id = s)
  ) then
    raise exception 'species_not_found' using errcode = 'P0001';
  end if;
  -- Fotos só da pasta do próprio dono no bucket do app (nada de imagem de fora).
  if exists (select 1 from unnest(new.photos) as p where p is null or p !~ v_photo_url) then
    raise exception 'invalid_photo' using errcode = 'P0001';
  end if;

  if tg_op = 'INSERT' then
    -- Trava por dono: INSERTs em paralelo não furam o limite.
    perform pg_advisory_xact_lock(hashtext(new.owner_id::text));
    if (select count(*) from public.fisheries where owner_id = new.owner_id) >= 5 then
      raise exception 'fishery_limit_reached' using errcode = 'P0001';
    end if;
  else
    new.updated_at := now();
    -- Recusado e editado pelo dono = volta para análise.
    if old.status = 'rejected' and new.status = 'rejected' then
      new.status := 'pending';
    end if;
    -- Aprovado não vira anúncio livre: mudar o que identifica o pesqueiro (nome, local, contato,
    -- fotos, texto) volta para análise. Preço, horário, estrutura e espécies seguem no ar.
    if old.status = 'approved' and new.status = 'approved' and not public.is_admin()
       and row(new.name, new.lat, new.lng, new.whatsapp, new.instagram, new.description, new.photos, new.address)
           is distinct from
           row(old.name, old.lat, old.lng, old.whatsapp, old.instagram, old.description, old.photos, old.address) then
      new.status := 'pending';
    end if;
  end if;

  -- Coluna antiga mantida coerente: visível = aprovado.
  new.listing_active := new.status = 'approved';
  return new;
end;
$$;

create trigger fisheries_validate before insert or update on public.fisheries
  for each row execute function public.validate_fishery();

-- ---------------------------------------------------------------------------------------
-- RLS e privilégios: o dono grava só os campos do cadastro e lê só os seus pela tabela
-- ---------------------------------------------------------------------------------------
drop policy "fisheries: listagens ativas são públicas" on public.fisheries;
create policy "fisheries: dono lê os seus" on public.fisheries
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "fisheries: dono apaga" on public.fisheries
  for delete to authenticated using (owner_id = (select auth.uid()));

revoke all on public.fisheries from anon;
revoke insert, update on public.fisheries from authenticated;
grant insert (
  owner_id, name, lat, lng, species, photos, whatsapp, description, kind, city, state, country,
  address, currency, entry_price, price_per_kg, camping, camping_price, amenities, opening_hours,
  instagram
) on public.fisheries to authenticated;
grant update (
  name, lat, lng, species, photos, whatsapp, description, kind, city, state, country, address,
  currency, entry_price, price_per_kg, camping, camping_price, amenities, opening_hours, instagram
) on public.fisheries to authenticated;

-- ---------------------------------------------------------------------------------------
-- Administração (moderação e plano Parceiro)
-- ---------------------------------------------------------------------------------------
create function public.admin_list_fisheries(p_status text default 'pending')
returns table (
  id uuid, name text, kind text, city text, state text, country text, whatsapp text,
  owner_name text, owner_email text, status text, partner_until timestamptz, created_at timestamptz,
  updated_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_required' using errcode = 'P0001';
  end if;
  return query
    select f.id, f.name, f.kind, f.city, f.state, f.country, f.whatsapp, u.name, u.email,
           f.status, f.partner_until, f.created_at, f.updated_at
    from public.fisheries f
    join public.users u on u.id = f.owner_id
    where p_status is null or f.status = p_status
    order by f.updated_at desc
    limit 200;
end;
$$;

create function public.admin_set_fishery_status(p_id uuid, p_status text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'admin_required' using errcode = 'P0001';
  end if;
  if p_status not in ('pending', 'approved', 'rejected') then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.fisheries where id = p_id) then
    raise exception 'fishery_not_found' using errcode = 'P0001';
  end if;
  -- Só grava se mudou (recusar de novo um recusado não pode virar "editado pelo dono").
  update public.fisheries set status = p_status where id = p_id and status <> p_status;
  return p_status;
end;
$$;

-- Ativa (ou estende) o Parceiro por N meses; 0 encerra na hora. Pagamento é fora da loja (CHG-006).
create function public.admin_set_fishery_partner(p_id uuid, p_months integer) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_status text;
  v_until timestamptz;
begin
  if not public.is_admin() then
    raise exception 'admin_required' using errcode = 'P0001';
  end if;
  if p_months is null or p_months < 0 or p_months > 24 then
    raise exception 'invalid_months' using errcode = 'P0001';
  end if;
  select status, partner_until into v_status, v_until from public.fisheries where id = p_id;
  if not found then
    raise exception 'fishery_not_found' using errcode = 'P0001';
  end if;
  if v_status <> 'approved' then
    raise exception 'fishery_not_approved' using errcode = 'P0001';
  end if;
  v_until := case
    when p_months = 0 then null
    else greatest(coalesce(v_until, now()), now()) + make_interval(months => p_months)
  end;
  update public.fisheries set partner_until = v_until where id = p_id;
  return v_until;
end;
$$;

-- ---------------------------------------------------------------------------------------
-- Leitura pública (aprovados). Campos do Parceiro só voltam com o plano ativo.
-- ---------------------------------------------------------------------------------------
create function public.search_fisheries(
  p_lat double precision default null,
  p_lng double precision default null,
  p_radius_km integer default 50,
  p_kind text default null,
  p_camping boolean default null,
  p_species text default null,
  p_query text default null,
  p_country text default null,
  p_limit integer default 50
)
returns table (
  id uuid, name text, kind text, city text, state text, country text,
  lat double precision, lng double precision, distance_km double precision,
  camping boolean, is_partner boolean, cover_photo text,
  entry_price numeric, price_per_kg numeric, currency text, species text[]
)
language sql stable security definer set search_path = '' as $$
  with params as (
    select
      case when p_lat is null or p_lng is null then null
           else extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography
      end as origin,
      least(greatest(coalesce(p_radius_km, 50), 1), 300) * 1000.0 as radius_m,
      nullif(trim(left(p_query, 60)), '') as q
  ),
  base as (
    select f.*, coalesce(f.partner_until > now(), false) as partner,
           case when pr.origin is null then null
                else extensions.st_distance(f.geom::extensions.geography, pr.origin) / 1000.0
           end as dist
    from public.fisheries f, params pr
    where f.status = 'approved'
      and f.geom is not null
      and (pr.origin is null or extensions.st_dwithin(f.geom::extensions.geography, pr.origin, pr.radius_m))
      and (p_kind is null or f.kind = p_kind or f.kind = 'both')
      and (p_camping is not true or f.camping)
      and (p_country is null or f.country = p_country)
      and (pr.q is null or f.name ilike '%' || pr.q || '%' or f.city ilike '%' || pr.q || '%')
  )
  select b.id, b.name, b.kind, b.city, b.state, b.country, b.lat, b.lng, b.dist,
         b.camping, b.partner,
         case when b.partner then b.photos[1] end,
         case when b.partner then b.entry_price end,
         case when b.partner then b.price_per_kg end,
         b.currency,
         case when b.partner then b.species else '{}'::text[] end
  from base b
  where p_species is null or (b.partner and p_species = any (b.species))
  order by b.partner desc, b.dist asc nulls last, b.name asc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

-- Ficha de um pesqueiro: aprovado para todos; o dono (e o admin) também veem em análise. O admin
-- vê todos os campos, para revisar o que vai aparecer quando o Parceiro for ativado.
create function public.get_fishery(p_id uuid)
returns table (
  id uuid, name text, kind text, city text, state text, country text, lat double precision,
  lng double precision, camping boolean, whatsapp text, is_partner boolean,
  partner_until timestamptz, status text, is_mine boolean, address text, instagram text,
  description text, opening_hours text, amenities text[], photos text[], species text[],
  entry_price numeric, price_per_kg numeric, camping_price numeric, currency text
)
language sql stable security definer set search_path = '' as $$
  select f.id, f.name, f.kind, f.city, f.state, f.country, f.lat, f.lng, f.camping, f.whatsapp,
         x.partner,
         case when x.manage then f.partner_until end,
         case when x.manage then f.status else 'approved' end,
         x.mine,
         case when x.full_view then f.address end,
         case when x.full_view then f.instagram end,
         case when x.full_view then f.description end,
         case when x.full_view then f.opening_hours end,
         case when x.full_view then f.amenities else '{}'::text[] end,
         case when x.full_view then f.photos else '{}'::text[] end,
         case when x.full_view then f.species else '{}'::text[] end,
         case when x.full_view then f.entry_price end,
         case when x.full_view then f.price_per_kg end,
         case when x.full_view then f.camping_price end,
         f.currency
  from public.fisheries f
  cross join lateral (
    select coalesce(f.partner_until > now(), false) as partner,
           coalesce(f.owner_id = auth.uid(), false) as mine,
           coalesce(f.owner_id = auth.uid(), false) or public.is_admin() as manage,
           coalesce(f.partner_until > now(), false) or public.is_admin() as full_view
  ) x
  where f.id = p_id and (f.status = 'approved' or x.manage);
$$;

-- ---------------------------------------------------------------------------------------
-- Números para o dono: quem abriu a ficha e clicou em WhatsApp/Como chegar (únicos por dia)
-- ---------------------------------------------------------------------------------------
create table public.fishery_events (
  fishery_id uuid not null references public.fisheries (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('view', 'whatsapp', 'directions')),
  day date not null default ((now() at time zone 'utc')::date),
  primary key (fishery_id, kind, day, user_id)
);
alter table public.fishery_events enable row level security;
revoke all on public.fishery_events from anon, authenticated;

create function public.track_fishery_event(p_id uuid, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  if p_kind not in ('view', 'whatsapp', 'directions') then
    raise exception 'invalid_event' using errcode = 'P0001';
  end if;
  -- O dono olhando o próprio pesqueiro não conta.
  insert into public.fishery_events (fishery_id, user_id, kind)
  select f.id, auth.uid(), p_kind
  from public.fisheries f
  where f.id = p_id and f.status = 'approved' and f.owner_id <> auth.uid()
  on conflict do nothing;
  -- Só os últimos 30 dias importam: não guarda histórico individual além disso.
  delete from public.fishery_events
  where fishery_id = p_id and day < ((now() at time zone 'utc')::date - 31);
end;
$$;

create function public.my_fishery_stats(p_id uuid)
returns table (views bigint, whatsapp bigint, directions bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.fisheries where id = p_id and owner_id = auth.uid())
     and not public.is_admin() then
    raise exception 'not_owner' using errcode = 'P0001';
  end if;
  return query
    select count(*) filter (where e.kind = 'view'),
           count(*) filter (where e.kind = 'whatsapp'),
           count(*) filter (where e.kind = 'directions')
    from public.fishery_events e
    where e.fishery_id = p_id
      and e.day >= ((now() at time zone 'utc')::date - 30);
end;
$$;

-- ---------------------------------------------------------------------------------------
-- Execução: busca e ficha são públicas; o resto exige login (e admin, quando for o caso)
-- ---------------------------------------------------------------------------------------
revoke execute on function public.validate_fishery() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.admin_list_fisheries(text) from public, anon;
revoke execute on function public.admin_set_fishery_status(uuid, text) from public, anon;
revoke execute on function public.admin_set_fishery_partner(uuid, integer) from public, anon;
revoke execute on function public.track_fishery_event(uuid, text) from public, anon;
revoke execute on function public.my_fishery_stats(uuid) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_list_fisheries(text) to authenticated;
grant execute on function public.admin_set_fishery_status(uuid, text) to authenticated;
grant execute on function public.admin_set_fishery_partner(uuid, integer) to authenticated;
grant execute on function public.track_fishery_event(uuid, text) to authenticated;
grant execute on function public.my_fishery_stats(uuid) to authenticated;
grant execute on function public.search_fisheries(
  double precision, double precision, integer, text, boolean, text, text, text, integer
) to anon, authenticated;
grant execute on function public.get_fishery(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------------------
-- Storage: fotos dos pesqueiros (leitura pública; cada dono grava só na sua pasta)
-- ---------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fishery-photos', 'fishery-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy "fishery-photos: envia na própria pasta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fishery-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fishery-photos: apaga da própria pasta" on storage.objects
  for delete to authenticated
  using (bucket_id = 'fishery-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "fishery-photos: lista a própria pasta" on storage.objects
  for select to authenticated
  using (bucket_id = 'fishery-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
