-- BUG-002 (mitigação da janela da CDN). A limpeza do EXIF no servidor regrava a foto no mesmo
-- caminho, mas a CDN do Storage pode ter guardado a versão anterior (com GPS) por até 1 h
-- (max-age 3600 dos envios do app) — medido na release da Fase A: sem parâmetro anti-cache, até
-- o download autenticado recebe a cópia antiga. Para o "Local privado" não vazar pela foto, o
-- feed esconde dos OUTROS usuários a foto de captura privada enquanto o arquivo no Storage tiver
-- menos de 65 minutos (conta pela criação do objeto, então cobre também a troca de foto na
-- edição). O dono sempre vê. Rankings já excluem capturas privadas; o perfil público usa o
-- get_feed com p_author. Sai quando o app limpar a foto no aparelho (1.2.0+) e a janela sumir.
-- Mesma assinatura e colunas do 20261212120000_free_visivel.sql: create or replace basta.

create or replace function public.get_feed(
  p_limit integer default 20,
  p_before timestamptz default null,
  p_following boolean default false,
  p_author uuid default null
)
returns table (
  catch_id uuid, user_id uuid, user_name text, user_country text, species_id text,
  size_cm real, weight_kg real, photo_url text, caught_at timestamptz, is_private boolean,
  place text, bait text, like_count bigint, liked_by_me boolean, user_plan text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  return query
    select c.id, c.user_id, u.name, u.country, c.species_id, c.size_cm, c.weight_kg,
           case
             when c.is_private and c.user_id <> auth.uid() and exists (
               select 1 from storage.objects o
               where o.bucket_id = 'catch-photos'
                 and o.name = split_part(c.photo_url, '/catch-photos/', 2)
                 and o.created_at > now() - interval '65 minutes'
             ) then null
             else c.photo_url
           end,
           c.caught_at, c.is_private,
           case when c.is_private then null else c.place end,
           c.bait,
           (select count(*) from public.likes l where l.catch_id = c.id),
           exists (select 1 from public.likes l where l.catch_id = c.id and l.user_id = auth.uid()),
           u.plan
    from public.catches c
    join public.users u on u.id = c.user_id
    where (p_before is null or c.caught_at < p_before)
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
revoke execute on function public.get_feed(integer, timestamptz, boolean, uuid) from public, anon;
grant execute on function public.get_feed(integer, timestamptz, boolean, uuid) to authenticated;
