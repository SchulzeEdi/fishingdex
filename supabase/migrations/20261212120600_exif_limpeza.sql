-- BUG-002: foto pública sem GPS. Aditiva.
-- Cada foto nova em catch-photos/fishery-photos chama a Edge Function strip-exif (pg_net), que
-- baixa o arquivo com a service role, tira os metadados (EXIF/XMP com GPS) e regrava no mesmo
-- caminho. Vale para qualquer cliente, inclusive os apps já publicados (11/16), que mandam a foto
-- com o EXIF da câmera (o expo-image-picker no Android copia o EXIF para a foto comprimida).
--
-- Configuração (fora do repositório, no Vault do projeto; passo a passo em
-- docs/release/exif-limpeza.md):
--   select vault.create_secret('https://<ref>.supabase.co/functions/v1/strip-exif', 'exif_strip_url');
--   select vault.create_secret('<o mesmo valor de EXIF_STRIP_SECRET da função>', 'exif_strip_secret');
-- Sem pg_net, sem Vault ou sem os dois segredos (testes locais/CI, ou para desligar) o gatilho não
-- faz nada. O pg_net é ligado pela 20261210120000_push_notifications.sql.
--
-- Sem loop: o gatilho é só de INSERT. A regravação da função é um upsert sobre a linha que já
-- existe (no Storage, INSERT ... ON CONFLICT DO UPDATE), que não dispara AFTER INSERT; e, mesmo que
-- disparasse, a segunda passada não acha nada para tirar e não regrava.
-- O envio da foto nunca falha por causa do gatilho: qualquer erro vira aviso no log do Postgres.

create function public.request_exif_strip() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_secret text;
begin
  if to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null
     or to_regclass('vault.decrypted_secrets') is null then
    return null;
  end if;
  execute $q$
    select (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'exif_strip_url'),
           (select s.decrypted_secret from vault.decrypted_secrets s where s.name = 'exif_strip_secret')
  $q$ into v_url, v_secret;
  if coalesce(v_url, '') = '' or coalesce(v_secret, '') = '' then
    return null;
  end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := $4)'
    using v_url,
          jsonb_build_object('bucket', new.bucket_id, 'name', new.name),
          jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
          30000;
  return null;
exception when others then
  raise warning 'strip-exif: % (%)', sqlerrm, sqlstate;
  return null;
end;
$$;
revoke execute on function public.request_exif_strip() from public, anon, authenticated;

-- Se o papel da migration não puder criar gatilho em storage.objects, a migration não trava o
-- deploy: avisa e o guia manda conferir o gatilho e usar o plano B (Database Webhook do painel).
do $$
begin
  execute $t$
    create trigger objects_strip_exif after insert on storage.objects
      for each row when (new.bucket_id in ('catch-photos', 'fishery-photos'))
      execute function public.request_exif_strip()
  $t$;
exception when insufficient_privilege then
  raise warning 'BUG-002: sem permissão para criar o gatilho objects_strip_exif em storage.objects — ver docs/release/exif-limpeza.md (plano B)';
end;
$$;
