-- T-28 (SPRINT-008 · PRD-V1-02 RF-5, RF-6, RNF-4): localização e equipamento opcionais na captura.
-- Aditiva: nenhuma coluna nova, nenhuma RPC muda de assinatura. Os apps 11 e 16 já publicados não
-- mandam estes campos e seguem iguais.
--
-- As colunas lat, lng, geom, rod, reel e line existem desde a migration inicial e o registro
-- (insert) já podia gravá-las. O que faltava:
--   1. editar: o grant de update por coluna do CHG-010 (20261208120000_catch_edit.sql) não incluía
--      lat/lng/rod/reel/line. Libera só essas 5, para o dono (a policy "catches: edita as
--      próprias" continua sendo o filtro). geom NÃO entra: é sempre derivada de lat/lng pelo
--      gatilho; data, dono, pesqueiro e moderação continuam do servidor.
--   2. validar no servidor (o app valida antes, com os mesmos limites):
--      - vara, molinete/carretilha e linha: texto curto, até 60 caracteres (como `place`);
--      - lat em [-90, 90] e lng em [-180, 180] (NaN e infinito ficam fora), e os dois juntos
--        (ou nenhum).
--      Constraints NOT VALID, como as de fisheries: valem para todo insert/update a partir de agora
--      sem varrer a tabela (o app nunca gravou estes campos antes da 1.2.0).
--   3. remover o ponto: sync_geom só preenchia geom quando havia lat/lng; ao apagar o ponto na
--      edição a geom antiga ficava gravada. Agora sem lat/lng a geom também fica nula. Em
--      fisheries lat/lng são obrigatórios, então nada muda lá.
--
-- Privacidade (RNF-4): lat/lng/geom e o equipamento continuam só do dono. A leitura direta da tabela
-- é só das próprias capturas (RLS "catches: lê as próprias"), e nenhuma RPC que devolve captura de
-- outra pessoa (get_feed, get_ranking, get_fishery_ranking, get_public_profile, log_catch_share)
-- tem essas colunas — conferido em supabase/tests/17_local_e_equipamento.sql. A única RPC com a
-- posição da captura é my_catch_points (T-21), filtrada por auth.uid().

grant update (lat, lng, rod, reel, line) on public.catches to authenticated;

alter table public.catches
  add constraint catches_rod_len check (char_length(rod) <= 60) not valid,
  add constraint catches_reel_len check (char_length(reel) <= 60) not valid,
  add constraint catches_line_len check (char_length(line) <= 60) not valid,
  add constraint catches_lat_range check (lat between -90 and 90) not valid,
  add constraint catches_lng_range check (lng between -180 and 180) not valid,
  add constraint catches_lat_lng_pair check ((lat is null) = (lng is null)) not valid;

create or replace function public.sync_geom() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.lat is not null and new.lng is not null then
    new.geom := extensions.st_setsrid(extensions.st_makepoint(new.lng, new.lat), 4326);
  else
    new.geom := null;
  end if;
  return new;
end;
$$;
