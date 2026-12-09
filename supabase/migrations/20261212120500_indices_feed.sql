-- CHG-017 / follow-up da T-12 (PRD-V1-02 RNF-2: p95 do feed e do ranking ≤ 2 s). Aditiva.
-- Sem o filtro de plano (T-12), o feed e o ranking passam a varrer as capturas de TODO mundo.
-- Índices para as consultas de get_feed, get_ranking e get_public_profile não dependerem de
-- varrer a tabela inteira com o volume maior. `if not exists`: reaplicar não quebra.
-- (Sem CONCURRENTLY: o db push roda a migration numa transação; as tabelas ainda são pequenas e o
-- lock de criação dura pouco.)

-- Feed da comunidade: `order by caught_at desc limit N` com `caught_at < p_before` (paginação),
-- sem filtro de autor. Com este índice o banco lê as capturas mais novas em ordem e para quando
-- junta N visíveis, em vez de ordenar tudo. Também serve o recorte de período do ranking
-- (`caught_at >= início do mês/ano`) e o líder do mês em notify_ranking.
-- (Capturas de um pescador, p_author, já usam catches_user_idx (user_id, caught_at desc).)
create index if not exists catches_caught_at_idx on public.catches (caught_at desc);

-- Ranking geral: só entra captura pública com foto, em `order by size_cm desc, caught_at asc
-- limit N`. Índice parcial com exatamente esse filtro e essa ordem: guarda só as linhas que podem
-- entrar no ranking (menor que catches_size_idx) e deixa o banco percorrer em ordem e parar no
-- limite. O predicado repete o da consulta (`is_private = false and photo_url is not null`) para
-- o planejador conseguir usá-lo.
-- Recorte por espécie: catches_species_idx (species_id) já reduz às capturas da espécie, que são
-- poucas para ordenar; um índice (species_id, size_cm) só se o volume pedir.
-- Ranking do pesqueiro: já tem catches_fishery_idx (fishery_id, size_cm desc).
create index if not exists catches_ranking_idx on public.catches (size_cm desc, caught_at)
  where is_private = false and photo_url is not null;

-- Seguidores: get_public_profile conta `follows where followee_id = X` (agora para o perfil de
-- qualquer pescador, não só Pro) e o RLS "follows: vê as suas" filtra por followee_id. A chave
-- primária (follower_id, followee_id) não serve para buscar só por followee_id.
-- (O feed "Seguindo" procura `follower_id = eu and followee_id = autor`: a chave primária basta.)
create index if not exists follows_followee_idx on public.follows (followee_id);
