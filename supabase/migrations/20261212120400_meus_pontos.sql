-- PRD-V1-02 · T-21 — Mapa dos meus pontos (Pro). RF-6, D-19, RNF-4, ADR-0009. Aditiva: só uma
-- função nova; nada muda para os apps 11 e 16 já publicados.
--
-- my_catch_points(): as capturas do PRÓPRIO usuário (auth.uid()) que têm local, inclusive as de
-- local privado (só o dono recebe; ninguém recebe os pontos de outro). O ponto é a posição gravada
-- na captura (lat/lng) ou, sem ela, a do pesqueiro aprovado em que a captura foi marcada (captura
-- privada nunca fica no pesqueiro: o servidor tira a marcação no registro e na edição).
-- Coordenada fora do globo fica de fora (o MapLibre recusa e o mapa quebraria). Até 500 pontos,
-- os mais recentes primeiro.
--
-- security definer porque a tabela de pesqueiros só é legível pelo dono (as portas públicas são
-- search_fisheries/get_fishery); o isolamento é o filtro c.user_id = auth.uid() (sem login =
-- nenhuma linha). O plano Pro é gate de produto no app (D-19): os dados já são do próprio usuário
-- (RLS de catches) e a posição do pesqueiro aprovado já é pública.
create or replace function public.my_catch_points()
returns table (
  catch_id uuid, species_id text, bait text, size_cm real, weight_kg real, photo_url text,
  caught_at timestamptz, is_private boolean, place text, fishery_name text,
  lat double precision, lng double precision
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.species_id, c.bait, c.size_cm, c.weight_kg, c.photo_url, c.caught_at,
         c.is_private, c.place, f.name, p.lat, p.lng
  from public.catches c
  left join public.fisheries f on f.id = c.fishery_id and f.status = 'approved'
  cross join lateral (
    select case when c.lat is not null and c.lng is not null then c.lat else f.lat end as lat,
           case when c.lat is not null and c.lng is not null then c.lng else f.lng end as lng
  ) p
  where c.user_id = auth.uid()
    and p.lat between -90 and 90
    and p.lng between -180 and 180
  order by c.caught_at desc
  limit 500;
$$;

revoke execute on function public.my_catch_points() from public, anon;
grant execute on function public.my_catch_points() to authenticated;
