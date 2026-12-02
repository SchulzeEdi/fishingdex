-- Testes dos pesqueiros (CHG-006): moderação, privilégios do dono, corte de campos do Parceiro,
-- admin e números. Roda depois do shim + migrations (independente de 01). Falha = exceção.
-- O = dono (BR), P = pescador, M = admin.
\set ON_ERROR_STOP 1
\set o '44444444-4444-4444-4444-444444444444'
\set p '55555555-5555-5555-5555-555555555555'
\set m '66666666-6666-6666-6666-666666666666'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'o', 'o@test.dev', '{"name":"Seu Jorge","country":"BR"}'),
  (:'p', 'p@test.dev', '{"name":"Rafael","country":"BR"}'),
  (:'m', 'm@test.dev', '{"name":"Admin","country":"BR"}');
insert into public.admins (user_id) values (:'m');
-- Host do Storage dos testes (em produção é o do projeto).
update public.app_settings set value = '"abc.supabase.co"' where key = 'storage_host';

-- ===================== Como O (dono) =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'o')::text, true);

-- Rio do Sul/SC; o segundo fica a ~90 km (Blumenau)
insert into public.fisheries (owner_id, name, lat, lng, kind, city, state, whatsapp, camping,
                              entry_price, price_per_kg, species, amenities, photos)
values (:'o', 'Pesqueiro do Jorge', -27.2142, -49.6431, 'harvest', 'Rio do Sul', 'SC', '5547999990000',
        true, 30, 25.9, array['tilapia', 'dourado', 'tilapia'], array['restaurant', 'parking'],
        array['https://abc.supabase.co/storage/v1/object/public/fishery-photos/44444444-4444-4444-4444-444444444444/f1.jpg']);
insert into public.fisheries (owner_id, name, lat, lng, kind, city, state, whatsapp)
values (:'o', 'Lagoa Azul', -26.9194, -49.0661, 'sport', 'Blumenau', 'SC', '5547988880000');

do $$
declare v_id uuid;
begin
  assert (select count(*) from public.fisheries) = 2, 'dono lê os seus';
  assert (select status from public.fisheries where name = 'Pesqueiro do Jorge') = 'pending', 'entra em análise';
  assert (select listing_active from public.fisheries where name = 'Pesqueiro do Jorge') = false;
  assert (select species from public.fisheries where name = 'Pesqueiro do Jorge') = array['dourado', 'tilapia'],
    'espécies sem repetição';
  select id into v_id from public.fisheries where name = 'Pesqueiro do Jorge';

  -- o dono não aprova nem vira Parceiro sozinho
  begin
    update public.fisheries set status = 'approved' where id = v_id;
    raise exception 'esperava bloqueio do status';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.fisheries set partner_until = now() + interval '1 year' where id = v_id;
    raise exception 'esperava bloqueio do partner_until';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.fisheries set listing_active = true where id = v_id;
    raise exception 'esperava bloqueio do listing_active';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.fisheries (owner_id, name, lat, lng, status) values
      ('44444444-4444-4444-4444-444444444444', 'Aprovado na marra', -27, -49, 'approved');
    raise exception 'esperava bloqueio do status no insert';
  exception when insufficient_privilege then null;
  end;
  -- nem cadastra em nome de outro
  begin
    insert into public.fisheries (owner_id, name, lat, lng) values
      ('55555555-5555-5555-5555-555555555555', 'Em nome do Rafael', -27, -49);
    raise exception 'esperava violação de RLS';
  exception when insufficient_privilege then null;
  end;
  -- espécie fora do catálogo e foto de fora do bucket
  begin
    insert into public.fisheries (owner_id, name, lat, lng, species) values
      ('44444444-4444-4444-4444-444444444444', 'Peixe inventado', -27, -49, array['nao-existe']);
    raise exception 'esperava species_not_found';
  exception when others then
    if sqlerrm <> 'species_not_found' then raise; end if;
  end;
  begin
    update public.fisheries set photos = array['https://evil.example/x.jpg'] where id = v_id;
    raise exception 'esperava invalid_photo';
  exception when others then
    if sqlerrm <> 'invalid_photo' then raise; end if;
  end;
  begin
    update public.fisheries
    set photos = array['https://abc.supabase.co/storage/v1/object/public/fishery-photos/55555555-5555-5555-5555-555555555555/x.jpg']
    where id = v_id;
    raise exception 'esperava invalid_photo (pasta de outro)';
  exception when others then
    if sqlerrm <> 'invalid_photo' then raise; end if;
  end;
  begin
    update public.fisheries
    set photos = array['https://evil.supabase.co/storage/v1/object/public/fishery-photos/44444444-4444-4444-4444-444444444444/x.jpg']
    where id = v_id;
    raise exception 'esperava invalid_photo (outro projeto Supabase)';
  exception when others then
    if sqlerrm <> 'invalid_photo' then raise; end if;
  end;
  begin
    update public.fisheries set photos = array[null]::text[] where id = v_id;
    raise exception 'esperava invalid_photo (nulo)';
  exception when others then
    if sqlerrm <> 'invalid_photo' then raise; end if;
  end;
  -- validações de formato
  begin
    update public.fisheries set whatsapp = '+55 (47) 9999' where id = v_id;
    raise exception 'esperava check do whatsapp';
  exception when check_violation then null;
  end;
  begin
    update public.fisheries set amenities = array['piscina'] where id = v_id;
    raise exception 'esperava check das comodidades';
  exception when check_violation then null;
  end;
  -- em análise: ninguém vê, o dono vê a ficha
  assert (select count(*) from public.search_fisheries()) = 0, 'pendente não aparece na busca';
  assert (select count(*) from public.get_fishery(v_id)) = 1, 'dono vê a ficha em análise';
  assert (select status from public.get_fishery(v_id)) = 'pending';
  -- admin só para admin
  begin
    perform public.admin_set_fishery_status(v_id, 'approved');
    raise exception 'esperava admin_required';
  exception when others then
    if sqlerrm <> 'admin_required' then raise; end if;
  end;
  assert public.is_admin() = false;
end $$;

-- limite de 5 pesqueiros por conta
insert into public.fisheries (owner_id, name, lat, lng) values
  (:'o', 'Extra 3', -27, -49), (:'o', 'Extra 4', -27, -49), (:'o', 'Extra 5', -27, -49);
do $$ begin
  begin
    insert into public.fisheries (owner_id, name, lat, lng) values
      ('44444444-4444-4444-4444-444444444444', 'Extra 6', -27, -49);
    raise exception 'esperava fishery_limit_reached';
  exception when others then
    if sqlerrm <> 'fishery_limit_reached' then raise; end if;
  end;
end $$;
delete from public.fisheries where name like 'Extra %';
commit;

-- ===================== Como P (outro usuário) =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'p')::text, true);
do $$ begin
  assert (select count(*) from public.fisheries) = 0, 'não lê pesqueiro dos outros pela tabela';
  update public.fisheries set name = 'Hackeado';
  delete from public.fisheries;
end $$;
commit;
do $$ begin
  assert not exists (select 1 from public.fisheries where name = 'Hackeado'), 'não edita o dos outros';
  assert (select count(*) from public.fisheries) = 2, 'não apaga o dos outros';
end $$;

-- ===================== Como M (admin): aprova e ativa o Parceiro =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'m')::text, true);
do $$
declare v_jorge uuid; v_lagoa uuid; v_until timestamptz;
begin
  assert public.is_admin(), 'admin reconhecido';
  assert (select count(*) from public.admin_list_fisheries('pending')) = 2;
  assert (select bool_and(updated_at is not null) from public.admin_list_fisheries(null)), 'lista traz updated_at';
  select id into v_jorge from public.admin_list_fisheries(null) where name = 'Pesqueiro do Jorge';
  select id into v_lagoa from public.admin_list_fisheries(null) where name = 'Lagoa Azul';
  -- Parceiro só depois de aprovado
  begin
    perform public.admin_set_fishery_partner(v_jorge, 1);
    raise exception 'esperava fishery_not_approved';
  exception when others then
    if sqlerrm <> 'fishery_not_approved' then raise; end if;
  end;
  perform public.admin_set_fishery_status(v_jorge, 'approved');
  perform public.admin_set_fishery_status(v_lagoa, 'approved');
  v_until := public.admin_set_fishery_partner(v_jorge, 1);
  assert v_until > now() + interval '27 days', 'Parceiro por 1 mês';
  -- estender soma ao que já tinha
  assert public.admin_set_fishery_partner(v_jorge, 1) > v_until + interval '27 days', 'estende';
  begin
    perform public.admin_set_fishery_partner(v_jorge, 99);
    raise exception 'esperava invalid_months';
  exception when others then
    if sqlerrm <> 'invalid_months' then raise; end if;
  end;
end $$;
commit;

do $$ begin
  assert (select listing_active from public.fisheries where name = 'Pesqueiro do Jorge'), 'aprovado = ativo';
end $$;

-- ===================== Como anon: busca e ficha públicas =====================
begin;
set local role anon;
do $$
declare v_jorge uuid; v_lagoa uuid; r record;
begin
  -- sem localização: Parceiro primeiro
  assert (select count(*) from public.search_fisheries()) = 2, 'aprovados aparecem';
  assert (select name from public.search_fisheries() limit 1) = 'Pesqueiro do Jorge', 'Parceiro no topo';
  select id into v_jorge from public.search_fisheries() where name = 'Pesqueiro do Jorge';
  select id into v_lagoa from public.search_fisheries() where name = 'Lagoa Azul';

  -- Parceiro: preços, espécies e foto; Básico: cortados
  select * into r from public.search_fisheries() where id = v_jorge;
  assert r.is_partner and r.entry_price = 30 and r.price_per_kg = 25.9 and r.cover_photo is not null;
  assert r.species = array['dourado', 'tilapia'];
  select * into r from public.search_fisheries() where id = v_lagoa;
  assert not r.is_partner and r.entry_price is null and r.cover_photo is null and r.species = '{}';

  -- raio: de Rio do Sul, 30 km pega só o Jorge; 150 km pega os dois, Parceiro primeiro
  assert (select count(*) from public.search_fisheries(-27.21, -49.64, 30)) = 1;
  assert (select count(*) from public.search_fisheries(-27.21, -49.64, 150)) = 2;
  select * into r from public.search_fisheries(-26.92, -49.07, 150) limit 1;
  assert r.id = v_jorge and r.distance_km > 50, 'Parceiro no topo mesmo mais longe';
  -- filtros
  assert (select count(*) from public.search_fisheries(p_kind => 'sport')) = 1, 'só esportiva';
  assert (select count(*) from public.search_fisheries(p_camping => true)) = 1, 'com camping';
  assert (select count(*) from public.search_fisheries(p_species => 'dourado')) = 1, 'por espécie (Parceiro)';
  assert (select count(*) from public.search_fisheries(p_query => 'blumenau')) = 1, 'por cidade';
  assert (select count(*) from public.search_fisheries(p_country => 'AR')) = 0, 'por país';

  -- ficha pública: Básico sem os campos do Parceiro, nada de status/plano
  select * into r from public.get_fishery(v_lagoa);
  assert r.whatsapp = '5547988880000' and r.photos = '{}' and r.description is null;
  assert r.status = 'approved' and r.partner_until is null and r.is_mine = false;
  select * into r from public.get_fishery(v_jorge);
  assert r.amenities = array['restaurant', 'parking'] and r.camping_price is null and r.entry_price = 30;

  -- anon não lê a tabela nem chama o que exige login
  begin
    perform * from public.fisheries;
    raise exception 'anon não lê a tabela';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.track_fishery_event(v_jorge, 'view');
    raise exception 'anon não registra evento';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

-- ===================== Números: P abre e chama no WhatsApp =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'p')::text, true);
do $$
declare v_jorge uuid := (select id from public.search_fisheries() where name = 'Pesqueiro do Jorge');
begin
  perform public.track_fishery_event(v_jorge, 'view');
  perform public.track_fishery_event(v_jorge, 'view');
  perform public.track_fishery_event(v_jorge, 'whatsapp');
  begin
    perform * from public.my_fishery_stats(v_jorge);
    raise exception 'esperava not_owner';
  exception when others then
    if sqlerrm <> 'not_owner' then raise; end if;
  end;
end $$;
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'o')::text, true);
do $$
declare v_jorge uuid := (select id from public.fisheries where name = 'Pesqueiro do Jorge'); r record;
begin
  perform public.track_fishery_event(v_jorge, 'view');  -- dono não conta
  select * into r from public.my_fishery_stats(v_jorge);
  assert r.views = 1 and r.whatsapp = 1 and r.directions = 0, 'únicos por pessoa/dia, sem o dono';
  -- dono vê plano e status na própria ficha
  assert (select partner_until from public.get_fishery(v_jorge)) > now();
end $$;
commit;

-- ===================== Recusado e editado pelo dono volta para análise =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'m')::text, true);
select public.admin_set_fishery_status((select id from public.admin_list_fisheries(null) where name = 'Lagoa Azul'), 'rejected');
select public.admin_set_fishery_status((select id from public.admin_list_fisheries(null) where name = 'Lagoa Azul'), 'rejected');
commit;
do $$ begin
  assert (select status from public.fisheries where name = 'Lagoa Azul') = 'rejected', 'recusar de novo continua recusado';
end $$;
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'o')::text, true);
update public.fisheries set description = 'Agora com foto e preço' where name = 'Lagoa Azul';
commit;
do $$ begin
  assert (select status from public.fisheries where name = 'Lagoa Azul') = 'pending', 'reenviado para análise';
  assert (select listing_active from public.fisheries where name = 'Lagoa Azul') = false;
end $$;

-- O admin revisa tudo, inclusive os campos do Parceiro de um Básico
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'m')::text, true);
do $$ begin
  assert (select description from public.get_fishery((select id from public.admin_list_fisheries(null) where name = 'Lagoa Azul')))
    = 'Agora com foto e preço', 'admin vê a descrição do Básico';
  assert (select status from public.get_fishery((select id from public.admin_list_fisheries(null) where name = 'Lagoa Azul')))
    = 'pending', 'admin vê o status';
end $$;
commit;

-- ===================== Aprovado: mudar identidade volta para análise =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'o')::text, true);
update public.fisheries set entry_price = 35, opening_hours = 'Todo dia' where name = 'Pesqueiro do Jorge';
commit;
do $$ begin
  assert (select status from public.fisheries where name = 'Pesqueiro do Jorge') = 'approved', 'preço e horário seguem no ar';
end $$;
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'o')::text, true);
update public.fisheries set whatsapp = '5547911112222' where name = 'Pesqueiro do Jorge';
commit;
do $$ begin
  assert (select status from public.fisheries where name = 'Pesqueiro do Jorge') = 'pending', 'trocar WhatsApp volta para análise';
  assert (select listing_active from public.fisheries where name = 'Pesqueiro do Jorge') = false;
  assert (select partner_until from public.fisheries where name = 'Pesqueiro do Jorge') > now(), 'Parceiro continua contratado';
end $$;
begin;
set local role anon;
do $$ begin
  assert (select count(*) from public.search_fisheries(p_query => 'Jorge')) = 0, 'em reanálise sai da busca';
end $$;
commit;
-- admin reaprova e o que o admin muda não dispara reanálise
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'m')::text, true);
select public.admin_set_fishery_status((select id from public.admin_list_fisheries(null) where name = 'Pesqueiro do Jorge'), 'approved');
commit;
do $$ begin
  assert (select status from public.fisheries where name = 'Pesqueiro do Jorge') = 'approved', 'reaprovado';
end $$;

\echo 'OK: pesqueiros (moderação, Parceiro, RLS, números)'
