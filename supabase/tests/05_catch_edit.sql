-- Testes de editar e excluir a própria captura (CHG-010). Roda depois do shim + migrations.
-- E = quem edita (Free), O = outro pescador.
\set ON_ERROR_STOP 1
\set e 'e0e0e0e0-0000-0000-0000-000000000001'
\set o 'e0e0e0e0-0000-0000-0000-000000000002'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'e', 'edita@test.dev', '{"name":"Edita","country":"BR"}'),
  (:'o', 'outro2@test.dev', '{"name":"Outro","country":"BR"}');

insert into public.fisheries (id, owner_id, name, lat, lng, status) values
  ('e0e0e0e0-2222-0000-0000-000000000001', :'o', 'Lagoa da Edição', -27.0, -49.0, 'approved');

-- 3 capturas de E (editar não passa pelas regras de registro, como o teto diário)
insert into public.catches (id, user_id, species_id, size_cm, photo_url, fishery_id) values
  ('e0e0e0e0-1111-0000-0000-000000000001', :'e', 'tilapia', 40, 'https://x/e1.jpg', 'e0e0e0e0-2222-0000-0000-000000000001'),
  ('e0e0e0e0-1111-0000-0000-000000000002', :'e', 'tilapia', 30, 'https://x/e2.jpg', null),
  ('e0e0e0e0-1111-0000-0000-000000000003', :'e', 'tilapia', 20, null, null),
  ('e0e0e0e0-1111-0000-0000-000000000004', :'o', 'tilapia', 35, 'https://x/o1.jpg', null);

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'e')::text, true);
do $$ begin
  -- edita os campos do formulário (o teto diário de registro não vale para editar)
  update public.catches set size_cm = 45, weight_kg = 2, bait = 'minhoca', place = 'Represa'
  where id = 'e0e0e0e0-1111-0000-0000-000000000001';
  assert (select size_cm from public.catches where id = 'e0e0e0e0-1111-0000-0000-000000000001') = 45;

  -- anti "mentira de pescador" vale na edição
  begin
    update public.catches set size_cm = 999 where id = 'e0e0e0e0-1111-0000-0000-000000000001';
    raise exception 'esperava size_exceeds_max';
  exception when others then
    if sqlerrm <> 'size_exceeds_max' then raise; end if;
  end;
  begin
    update public.catches set weight_kg = 999 where id = 'e0e0e0e0-1111-0000-0000-000000000001';
    raise exception 'esperava weight_exceeds_max';
  exception when others then
    if sqlerrm <> 'weight_exceeds_max' then raise; end if;
  end;
  begin
    update public.catches set species_id = 'nao-existe' where id = 'e0e0e0e0-1111-0000-0000-000000000001';
    raise exception 'esperava species_not_found';
  exception when others then
    if sqlerrm <> 'species_not_found' then raise; end if;
  end;

  -- campos do servidor não mudam
  begin
    update public.catches set caught_at = now() - interval '1 year' where id = 'e0e0e0e0-1111-0000-0000-000000000001';
    raise exception 'esperava sem permissão em caught_at';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.catches set user_id = 'e0e0e0e0-0000-0000-0000-000000000002' where id = 'e0e0e0e0-1111-0000-0000-000000000001';
    raise exception 'esperava sem permissão em user_id';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.catches set fishery_id = null where id = 'e0e0e0e0-1111-0000-0000-000000000001';
    raise exception 'esperava sem permissão em fishery_id';
  exception when insufficient_privilege then null;
  end;

  -- captura de outro: RLS não acha a linha
  update public.catches set size_cm = 1 where id = 'e0e0e0e0-1111-0000-0000-000000000004';
  delete from public.catches where id = 'e0e0e0e0-1111-0000-0000-000000000004';

  -- privado tira o pesqueiro
  update public.catches set is_private = true where id = 'e0e0e0e0-1111-0000-0000-000000000001';
  assert (select fishery_id from public.catches where id = 'e0e0e0e0-1111-0000-0000-000000000001') is null,
    'privada não fica no pesqueiro';

  -- capa: trocar a espécie desbloqueia a nova e solta a capa antiga
  perform public.set_dex_cover('tilapia', 'e0e0e0e0-1111-0000-0000-000000000002');
  update public.catches set species_id = 'traira' where id = 'e0e0e0e0-1111-0000-0000-000000000002';
  assert exists (select 1 from public.dex_unlocks where species_id = 'traira'), 'traíra desbloqueada';
  assert (select cover_catch_id from public.dex_unlocks where species_id = 'tilapia') is null, 'capa solta';

  -- capa: tirar a foto solta a capa
  perform public.set_dex_cover('tilapia', 'e0e0e0e0-1111-0000-0000-000000000001');
  update public.catches set photo_url = null where id = 'e0e0e0e0-1111-0000-0000-000000000001';
  assert (select cover_catch_id from public.dex_unlocks where species_id = 'tilapia') is null, 'capa sem foto';

  -- exclui a própria
  delete from public.catches where id = 'e0e0e0e0-1111-0000-0000-000000000003';
  assert (select count(*) from public.catches) = 2, 'sobram 2 de E';
end $$;
commit;

do $$ begin
  assert (select size_cm from public.catches where id = 'e0e0e0e0-1111-0000-0000-000000000004') = 35,
    'captura de outro intacta';
end $$;

-- anon não edita nem exclui
begin;
set local role anon;
do $$ begin
  begin
    update public.catches set size_cm = 1;
    raise exception 'anon não edita';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

\echo 'OK: editar e excluir captura'
