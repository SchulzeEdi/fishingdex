-- BUG-002 (janela da CDN): no feed, a foto de captura com "Local privado" fica escondida dos
-- outros usuários enquanto o arquivo no Storage tiver menos de 65 minutos. O dono sempre vê;
-- captura pública mostra a foto na hora. Roda depois do shim + migrations + testes anteriores.
\set ON_ERROR_STOP 1
\set a 'd16d16d1-0000-0000-0000-000000000001'
\set b 'd16d16d1-0000-0000-0000-000000000002'
\set base 'https://x.supabase.co/storage/v1/object/public/catch-photos/'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'a', 'a16@test.dev', '{"name":"Ana16","country":"BR"}'),
  (:'b', 'b16@test.dev', '{"name":"Beto16","country":"BR"}');

-- Arquivos no Storage: dois recém-enviados e um antigo
insert into storage.objects (bucket_id, name, created_at) values
  ('catch-photos', :'a' || '/privada-nova.jpg', now()),
  ('catch-photos', :'a' || '/publica-nova.jpg', now()),
  ('catch-photos', :'a' || '/privada-antiga.jpg', now() - interval '2 hours');

insert into public.catches (id, user_id, species_id, size_cm, photo_url, is_private) values
  ('d16d16d1-1111-0000-0000-000000000001', :'a', 'tilapia', 30, :'base' || :'a' || '/privada-nova.jpg', true),
  ('d16d16d1-1111-0000-0000-000000000002', :'a', 'tilapia', 31, :'base' || :'a' || '/publica-nova.jpg', false),
  ('d16d16d1-1111-0000-0000-000000000003', :'a', 'tilapia', 32, :'base' || :'a' || '/privada-antiga.jpg', true);

-- ===================== B (outro usuário) vê o feed de A =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'b')::text, true);
do $$
declare
  v_nova text; v_publica text; v_antiga text;
begin
  select photo_url into v_nova from public.get_feed(50, null, false, 'd16d16d1-0000-0000-0000-000000000001')
    where catch_id = 'd16d16d1-1111-0000-0000-000000000001';
  select photo_url into v_publica from public.get_feed(50, null, false, 'd16d16d1-0000-0000-0000-000000000001')
    where catch_id = 'd16d16d1-1111-0000-0000-000000000002';
  select photo_url into v_antiga from public.get_feed(50, null, false, 'd16d16d1-0000-0000-0000-000000000001')
    where catch_id = 'd16d16d1-1111-0000-0000-000000000003';
  assert v_nova is null,
    'CA-1: foto de captura privada com arquivo recém-enviado fica escondida dos outros';
  assert v_publica like '%/publica-nova.jpg',
    'CA-2: captura pública mostra a foto na hora';
  assert v_antiga like '%/privada-antiga.jpg',
    'CA-3: depois de 65 min a foto da captura privada volta a aparecer';
end $$;
rollback;

-- ===================== A (dono) sempre vê a própria foto =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'a')::text, true);
do $$
declare v_nova text;
begin
  select photo_url into v_nova from public.get_feed(50, null, false, 'd16d16d1-0000-0000-0000-000000000001')
    where catch_id = 'd16d16d1-1111-0000-0000-000000000001';
  assert v_nova like '%/privada-nova.jpg', 'CA-4: o dono vê a foto da própria captura privada na hora';
end $$;
rollback;

-- Contrato preservado: mesma assinatura, só logado executa
do $$ begin
  assert not has_function_privilege('anon', 'public.get_feed(integer, timestamptz, boolean, uuid)', 'execute'),
    'CA-5: anon continua sem executar o get_feed';
  assert has_function_privilege('authenticated', 'public.get_feed(integer, timestamptz, boolean, uuid)', 'execute'),
    'CA-5: authenticated continua executando o get_feed';
end $$;

delete from public.catches where user_id in (:'a', :'b');
delete from storage.objects where name like 'd16d16d1-%';
