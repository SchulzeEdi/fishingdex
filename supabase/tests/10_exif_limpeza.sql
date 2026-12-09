-- Testes do gatilho de limpeza de EXIF das fotos públicas (BUG-002). Roda depois do shim + migrations.
-- No CI não há pg_net nem Vault: o gatilho não faz nada. Para ver a chamada, o teste cria um
-- net.http_post e um vault.decrypted_secrets de mentira DENTRO de uma transação desfeita no fim
-- (os testes seguintes continuam sem pg_net).
-- U = pescador que envia as fotos.
\set ON_ERROR_STOP 1
\set u 'e10e10e1-0000-0000-0000-000000000001'

-- ===================== Gatilho instalado, só para INSERT nos dois buckets =====================
do $$ begin
  assert exists (
    select 1 from pg_trigger t
    where t.tgrelid = 'storage.objects'::regclass and t.tgname = 'objects_strip_exif' and not t.tgisinternal
  ), 'gatilho objects_strip_exif existe';
  assert not has_function_privilege('authenticated', 'public.request_exif_strip()', 'execute'),
    'o app não chama a função do gatilho direto';
end $$;

-- ===================== Sem pg_net nem Vault: a foto é gravada normalmente =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'u')::text, true);
insert into storage.objects (bucket_id, name) values ('catch-photos', :'u' || '/sem-pg-net.jpg');
commit;
do $$ begin
  assert exists (select 1 from storage.objects where name like '%/sem-pg-net.jpg'), 'foto gravada sem pg_net';
end $$;

-- ============ Daqui em diante, pg_net e Vault de mentira (tudo desfeito no rollback do fim) ============
begin;
create schema net;
create table net.calls (url text, body jsonb, headers jsonb, timeout_ms integer);
create function net.http_post(
  url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}',
  timeout_milliseconds integer default 5000
) returns bigint language plpgsql as $f$
begin
  if url like '%/fora-do-ar' then
    raise exception 'pg_net fora do ar';
  end if;
  insert into net.calls values (url, body, headers, timeout_milliseconds);
  return 1;
end;
$f$;

-- ===================== pg_net sem Vault: não chama ninguém =====================
insert into storage.objects (bucket_id, name) values ('catch-photos', :'u' || '/sem-vault.jpg');
do $$ begin
  assert (select count(*) from net.calls) = 0, 'sem Vault não chama a função';
end $$;

-- ===================== Vault sem os segredos: não chama ninguém =====================
create schema vault;
create table vault.decrypted_secrets (name text primary key, decrypted_secret text);
insert into vault.decrypted_secrets values ('exif_strip_url', 'https://ref.supabase.co/functions/v1/strip-exif');
insert into storage.objects (bucket_id, name) values ('catch-photos', :'u' || '/sem-segredo.jpg');
do $$ begin
  assert (select count(*) from net.calls) = 0, 'sem o segredo não chama a função';
end $$;
insert into vault.decrypted_secrets values ('exif_strip_secret', 's3gr3d0-de-teste');

-- ===================== Foto de captura enviada pelo app (RLS): chama a limpeza =====================
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'u')::text, true);
insert into storage.objects (bucket_id, name) values ('catch-photos', :'u' || '/p-captura.jpg');
reset role;
do $$
declare
  c net.calls%rowtype;
begin
  assert (select count(*) from net.calls) = 1, 'uma chamada para a foto nova';
  select * into c from net.calls;
  assert c.url = 'https://ref.supabase.co/functions/v1/strip-exif', 'URL vem do Vault: ' || c.url;
  assert c.body = jsonb_build_object('bucket', 'catch-photos', 'name', 'e10e10e1-0000-0000-0000-000000000001/p-captura.jpg'),
    'corpo com bucket e caminho: ' || c.body::text;
  assert c.headers ->> 'Authorization' = 'Bearer s3gr3d0-de-teste', 'segredo no Authorization';
  assert c.headers ->> 'Content-Type' = 'application/json';
  assert c.timeout_ms = 30000;
end $$;

-- ===================== Foto de pesqueiro: também chama =====================
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'u')::text, true);
insert into storage.objects (bucket_id, name) values ('fishery-photos', :'u' || '/f-lagoa.jpg');
reset role;
do $$ begin
  assert exists (select 1 from net.calls where body ->> 'bucket' = 'fishery-photos'
                 and body ->> 'name' like '%/f-lagoa.jpg'), 'foto do pesqueiro também é limpa';
  assert (select count(*) from net.calls) = 2;
end $$;

-- ===================== Outro bucket: não chama =====================
insert into storage.buckets (id, name, public) values ('outro-bucket', 'outro-bucket', false);
insert into storage.objects (bucket_id, name) values ('outro-bucket', :'u' || '/doc.pdf');
do $$ begin
  assert (select count(*) from net.calls) = 2, 'outro bucket não passa pela limpeza';
end $$;

-- ===================== Regravação da limpeza (upsert = UPDATE): não chama de novo (sem loop) =====================
update storage.objects set name = name where name like '%/p-captura.jpg';
do $$ begin
  assert (select count(*) from net.calls) = 2, 'a regravação não dispara outra limpeza';
end $$;

-- ===================== pg_net com erro: a foto é gravada mesmo assim =====================
update vault.decrypted_secrets set decrypted_secret = 'https://ref.supabase.co/functions/v1/fora-do-ar'
where name = 'exif_strip_url';
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'u')::text, true);
insert into storage.objects (bucket_id, name) values ('catch-photos', :'u' || '/p-com-erro.jpg');
reset role;
do $$ begin
  assert exists (select 1 from storage.objects where name like '%/p-com-erro.jpg'), 'erro no pg_net não barra o envio';
  assert (select count(*) from net.calls) = 2;
end $$;

rollback;

do $$ begin
  assert to_regclass('net.calls') is null and to_regclass('vault.decrypted_secrets') is null,
    'pg_net e Vault de mentira desfeitos';
end $$;

\echo 'OK: limpeza de EXIF (gatilho)'
