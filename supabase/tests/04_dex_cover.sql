-- Testes da capa da espécie na Coleção (CHG-009). Roda depois do shim + migrations.
-- C = pescador que escolhe a capa, O = outro pescador.
\set ON_ERROR_STOP 1
\set c 'c0c0c0c0-0000-0000-0000-000000000001'
\set o 'c0c0c0c0-0000-0000-0000-000000000002'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'c', 'capa@test.dev', '{"name":"Capa","country":"BR"}'),
  (:'o', 'outro@test.dev', '{"name":"Outro","country":"BR"}');

-- Capturas criadas pelo servidor (o trigger desbloqueia a espécie)
insert into public.catches (id, user_id, species_id, size_cm, photo_url) values
  ('c0c0c0c0-1111-0000-0000-000000000001', :'c', 'tilapia', 40, 'https://x/c1.jpg'),
  ('c0c0c0c0-1111-0000-0000-000000000002', :'c', 'tilapia', 35, null),
  ('c0c0c0c0-1111-0000-0000-000000000003', :'c', 'traira', 50, 'https://x/c3.jpg'),
  ('c0c0c0c0-1111-0000-0000-000000000004', :'o', 'tilapia', 30, 'https://x/o1.jpg');

begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'c')::text, true);
do $$ begin
  -- sem escolha: foto de referência
  assert (select cover_catch_id from public.dex_unlocks where species_id = 'tilapia') is null;

  perform public.set_dex_cover('tilapia', 'c0c0c0c0-1111-0000-0000-000000000001');
  assert (select cover_catch_id from public.dex_unlocks where species_id = 'tilapia')
    = 'c0c0c0c0-1111-0000-0000-000000000001', 'capa = captura própria com foto';

  begin
    perform public.set_dex_cover('tilapia', 'c0c0c0c0-1111-0000-0000-000000000002');
    raise exception 'esperava invalid_cover (sem foto)';
  exception when others then
    if sqlerrm <> 'invalid_cover' then raise; end if;
  end;
  begin
    perform public.set_dex_cover('tilapia', 'c0c0c0c0-1111-0000-0000-000000000004');
    raise exception 'esperava invalid_cover (captura de outro)';
  exception when others then
    if sqlerrm <> 'invalid_cover' then raise; end if;
  end;
  begin
    perform public.set_dex_cover('tilapia', 'c0c0c0c0-1111-0000-0000-000000000003');
    raise exception 'esperava invalid_cover (outra espécie)';
  exception when others then
    if sqlerrm <> 'invalid_cover' then raise; end if;
  end;
  begin
    perform public.set_dex_cover('dourado', null);
    raise exception 'esperava species_locked';
  exception when others then
    if sqlerrm <> 'species_locked' then raise; end if;
  end;
  begin
    update public.dex_unlocks set cover_catch_id = null where species_id = 'tilapia';
    raise exception 'esperava sem UPDATE direto';
  exception when insufficient_privilege then null;
  end;

  -- volta para a foto da espécie
  perform public.set_dex_cover('tilapia', null);
  assert (select cover_catch_id from public.dex_unlocks where species_id = 'tilapia') is null;
  perform public.set_dex_cover('tilapia', 'c0c0c0c0-1111-0000-0000-000000000001');
end $$;
commit;

-- O outro pescador não vê nem mexe na capa de C
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'o')::text, true);
do $$ begin
  assert (select count(*) from public.dex_unlocks where cover_catch_id is not null) = 0, 'só vê as próprias';
end $$;
commit;

-- anon não executa
begin;
set local role anon;
do $$ begin
  begin
    perform public.set_dex_cover('tilapia', null);
    raise exception 'anon não troca capa';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

-- Captura apagada: a capa volta para a foto da espécie
delete from public.catches where id = 'c0c0c0c0-1111-0000-0000-000000000001';
do $$ begin
  assert (select cover_catch_id from public.dex_unlocks
          where user_id = 'c0c0c0c0-0000-0000-0000-000000000001' and species_id = 'tilapia') is null;
end $$;

\echo 'OK: capa da espécie na Coleção'
