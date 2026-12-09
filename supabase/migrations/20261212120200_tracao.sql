-- PRD-V1-02 / CHG-017 — T-14: painel de tração (servidor) e contagem de compartilhamentos.
-- Aditiva (RNF-7): coluna nova com default, tabela nova e funções novas. Nada muda para os apps
-- 11/16 já publicados.
--
-- RF-9 / D-22: o fundador mede a meta de 60 dias (10 pesqueiros, 50 pescadores com 2+ capturas,
-- 30 toques em compartilhar, 30% das capturas marcadas em pesqueiro) sem contar as contas
-- internas (fundador, revisão da Play e teste). As contas internas são marcadas à mão na release
-- (T-16), sem e-mail neste repositório.

-- ---------------------------------------------------------------------------------------
-- Contas internas: só o admin marca (o app não consegue se marcar nem se desmarcar)
-- ---------------------------------------------------------------------------------------
alter table public.users add column is_internal boolean not null default false;
-- O app só grava as colunas liberadas uma a uma (nome, país, avatar, idioma, notificações).
-- Esta não entra na lista; o revoke deixa a intenção explícita.
revoke update (is_internal) on public.users from anon, authenticated;

create function public.admin_set_user_internal(p_user_id uuid, p_internal boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;
  if p_internal is null then
    raise exception 'invalid_value' using errcode = 'P0001';
  end if;
  -- O admin pode marcar a própria conta (o fundador é uma das contas internas).
  update public.users set is_internal = p_internal where id = p_user_id;
  if not found then
    raise exception 'user_not_found' using errcode = 'P0001';
  end if;
  return p_internal;
end;
$$;

-- ---------------------------------------------------------------------------------------
-- Toques em "Compartilhar" (RF-4): 1 linha por toque, gravada só pela RPC
-- ---------------------------------------------------------------------------------------
create table public.catch_shares (
  id bigint generated always as identity primary key,
  -- Captura apagada depois não apaga o toque: ele aconteceu e conta para a meta.
  catch_id uuid references public.catches (id) on delete set null,
  -- Conta excluída leva os próprios toques junto (exclusão de conta da Play).
  user_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index catch_shares_user_idx on public.catch_shares (user_id, created_at desc);
create index catch_shares_catch_idx on public.catch_shares (catch_id);
create index catch_shares_created_idx on public.catch_shares (created_at);

alter table public.catch_shares enable row level security;
-- Ninguém grava direto (só a RPC log_catch_share, que confere a captura) e só o admin lê.
revoke all on public.catch_shares from anon, authenticated;
grant select on public.catch_shares to authenticated;
create policy "catch_shares: só admin lê" on public.catch_shares
  for select to authenticated using ((select public.is_admin()));

-- Conta 1 toque em compartilhar para uma captura que o usuário pode ver:
--   * a própria (inclusive com local privado: o card não mostra o local);
--   * de outro pescador, se aparece para ele no app: local não privado, autor não banido e sem
--     bloqueio entre os dois, e captura não ocultada por denúncia (3+ ou denunciada por ele).
-- Visibilidade = a do feed depois da T-12 (D-15: sem filtro de plano). Captura inexistente e
-- captura que ele não vê dão o MESMO erro (catch_not_found): a resposta não revela se existe
-- uma captura privada de outro pescador com aquele id.
-- Anti-abuso: no máximo 100 toques por usuário em 24 h; acima disso devolve false sem gravar
-- (sem erro: falhar a contagem nunca pode impedir o compartilhamento, T-19 CA-5).
create function public.log_catch_share(p_catch_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.catches c
    where c.id = p_catch_id
      and (c.user_id = v_uid or (
        not c.is_private
        and not public.is_hidden_author(c.user_id)
        and (select count(*) from public.reports r where r.catch_id = c.id) < 3
        and not exists (select 1 from public.reports r where r.catch_id = c.id and r.reporter_id = v_uid)
      ))
  ) then
    raise exception 'catch_not_found' using errcode = 'P0001';
  end if;
  -- Trava por usuário: toques em paralelo não furam o teto.
  perform pg_advisory_xact_lock(hashtext('catch_shares:' || v_uid::text));
  if (select count(*) from public.catch_shares s
      where s.user_id = v_uid and s.created_at > now() - interval '24 hours') >= 100 then
    return false;
  end if;
  insert into public.catch_shares (catch_id, user_id) values (p_catch_id, v_uid);
  return true;
end;
$$;

-- ---------------------------------------------------------------------------------------
-- Painel de tração (RF-9): só admin, sem contas internas
-- ---------------------------------------------------------------------------------------
-- Devolve um JSON (formato no PR da T-14 e em src/features/traction-admin/model/traction.ts).
--
-- Quem conta: "pescador" = conta com is_internal = false e não banida. Contas banidas não internas
-- aparecem só em accounts.banned (foram tiradas da comunidade pela moderação, não são
-- pescadores reais para a meta).
--
-- Janela (p_since, opcional; padrão = desde sempre). Vale para o que é atividade:
--   * accounts.created_since       — contas criadas a partir de p_since;
--   * accounts.with_catches        — pescadores com 1+ captura registrada a partir de p_since;
--   * accounts.with_2plus_catches  — pescadores com 2+ capturas registradas a partir de p_since
--                                    (meta D-22: p_since = dia 0, a publicação da 1.2.0);
--   * catches.*                    — capturas registradas a partir de p_since; at_fishery_pct =
--                                    marcadas em pesqueiro / total, em %, 1 casa (null sem
--                                    capturas). Captura com local privado nunca tem pesqueiro;
--   * shares.*                     — toques a partir de p_since, feitos por pescadores;
--   * catches_per_week             — as últimas p_weeks semanas (padrão 12, de 1 a 52), da mais
--                                    antiga para a atual; semana = segunda 00:00 UTC
--                                    (week_start = 'YYYY-MM-DD'); semanas sem nada vêm com zero.
--                                    Também respeitam p_since.
-- Estado atual (não usa p_since): accounts.total, accounts.banned, subscribers.pro
-- (users.plan = 'pro'), fisheries.approved, fisheries.partners_active (aprovado com
-- partner_until no futuro).
-- Pesqueiros contam qualquer dono, inclusive conta interna: o fundador cadastra pesqueiros para
-- os donos (PRD-V1-02 R-5). fisheries.owned_by_internal mostra quantos dos aprovados são de
-- conta interna, para o painel descontar se quiser.
--
-- by_country: sempre 4 linhas, na ordem BR, AR, US e null (conta sem país). Contas, capturas,
-- toques e Pro pelo país da conta; pesqueiros pelo país do pesqueiro (que nunca é null).
create function public.admin_traction(p_since timestamptz default null, p_weeks integer default 12)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_weeks integer := least(greatest(coalesce(p_weeks, 12), 1), 52);
  v_this_week timestamp := date_trunc('week', now() at time zone 'utc');
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = 'P0001';
  end if;

  with people as (
    select u.id, u.country, u.plan, u.created_at
    from public.users u
    where not u.is_internal and u.banned_at is null
  ),
  win_catches as (
    select c.user_id, c.fishery_id, p.country,
           date_trunc('week', c.caught_at at time zone 'utc') as wk
    from public.catches c
    join people p on p.id = c.user_id
    where p_since is null or c.caught_at >= p_since
  ),
  per_user as (
    select w.user_id, w.country, count(*) as n
    from win_catches w
    group by w.user_id, w.country
  ),
  win_shares as (
    select s.user_id, s.catch_id, p.country,
           date_trunc('week', s.created_at at time zone 'utc') as wk
    from public.catch_shares s
    join people p on p.id = s.user_id
    where p_since is null or s.created_at >= p_since
  ),
  new_people as (
    select p.country, date_trunc('week', p.created_at at time zone 'utc') as wk
    from people p
    where p_since is null or p.created_at >= p_since
  ),
  approved as (
    select f.country, coalesce(f.partner_until > now(), false) as partner,
           coalesce(o.is_internal, false) as internal_owner
    from public.fisheries f
    left join public.users o on o.id = f.owner_id
    where f.status = 'approved'
  ),
  weeks as (
    select g.wk
    from generate_series(v_this_week - make_interval(weeks => v_weeks - 1), v_this_week, interval '1 week') as g(wk)
  ),
  countries as (
    select k.ord, k.country
    from (values (1, 'BR'::text), (2, 'AR'::text), (3, 'US'::text), (4, null::text)) as k(ord, country)
  )
  select jsonb_build_object(
    'generated_at', now(),
    'since', p_since,
    'weeks', v_weeks,
    'accounts', jsonb_build_object(
      'total', (select count(*) from people),
      'created_since', (select count(*) from new_people),
      'with_catches', (select count(*) from per_user),
      'with_2plus_catches', (select count(*) from per_user where n >= 2),
      'banned', (select count(*) from public.users u where not u.is_internal and u.banned_at is not null)
    ),
    'catches', (
      select jsonb_build_object(
        'total', count(*),
        'at_fishery', count(w.fishery_id),
        'at_fishery_pct', round(100.0 * count(w.fishery_id) / nullif(count(*), 0), 1)
      )
      from win_catches w
    ),
    'catches_per_week', (
      select jsonb_agg(jsonb_build_object(
        'week_start', to_char(ws.wk, 'YYYY-MM-DD'),
        'catches', (select count(*) from win_catches w where w.wk = ws.wk),
        'at_fishery', (select count(w.fishery_id) from win_catches w where w.wk = ws.wk),
        'new_accounts', (select count(*) from new_people n where n.wk = ws.wk),
        'shares', (select count(*) from win_shares s where s.wk = ws.wk)
      ) order by ws.wk)
      from weeks ws
    ),
    'shares', (
      select jsonb_build_object(
        'total', count(*),
        'sharers', count(distinct s.user_id),
        'catches', count(distinct s.catch_id)
      )
      from win_shares s
    ),
    'subscribers', jsonb_build_object(
      'pro', (select count(*) from people where plan = 'pro')
    ),
    'fisheries', (
      select jsonb_build_object(
        'approved', count(*),
        'partners_active', count(*) filter (where a.partner),
        'owned_by_internal', count(*) filter (where a.internal_owner)
      )
      from approved a
    ),
    'by_country', (
      select jsonb_agg(jsonb_build_object(
        'country', k.country,
        'accounts', (select count(*) from people p where p.country is not distinct from k.country),
        'with_2plus_catches', (select count(*) from per_user u
                               where u.n >= 2 and u.country is not distinct from k.country),
        'catches', (select count(*) from win_catches w where w.country is not distinct from k.country),
        'at_fishery', (select count(w.fishery_id) from win_catches w
                       where w.country is not distinct from k.country),
        'shares', (select count(*) from win_shares s where s.country is not distinct from k.country),
        'pro', (select count(*) from people p
                where p.plan = 'pro' and p.country is not distinct from k.country),
        'fisheries_approved', (select count(*) from approved a where a.country is not distinct from k.country),
        'partners_active', (select count(*) from approved a
                            where a.partner and a.country is not distinct from k.country)
      ) order by k.ord)
      from countries k
    )
  )
  into v_result;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------------------
-- Execução: tudo exige login; admin_* conferem is_admin() por dentro
-- ---------------------------------------------------------------------------------------
revoke execute on function public.admin_set_user_internal(uuid, boolean) from public, anon;
revoke execute on function public.log_catch_share(uuid) from public, anon;
revoke execute on function public.admin_traction(timestamptz, integer) from public, anon;
grant execute on function public.admin_set_user_internal(uuid, boolean) to authenticated;
grant execute on function public.log_catch_share(uuid) to authenticated;
grant execute on function public.admin_traction(timestamptz, integer) to authenticated;
