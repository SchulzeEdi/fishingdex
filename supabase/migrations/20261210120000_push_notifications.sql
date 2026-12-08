-- CHG-014: notificações push (Expo Push). Aditiva.
-- O banco grava a notificação numa caixa de saída e manda para o Expo Push com o pg_net
-- (sem servidor extra). Sem pg_net (testes locais) só grava.

do $$
begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net indisponível: notificações só ficam gravadas';
end;
$$;

-- Preferências do pescador: idioma das notificações e liga/desliga.
alter table public.users add column locale text not null default 'pt' check (locale in ('pt', 'es', 'en'));
alter table public.users add column notify boolean not null default true;
grant update (locale, notify) on public.users to authenticated;

-- Aparelhos que recebem push (um usuário pode ter vários; o token é do aparelho).
create table public.push_tokens (
  token text primary key check (char_length(token) between 10 and 200),
  user_id uuid not null default auth.uid() references public.users (id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
create policy "push: vê os seus" on public.push_tokens
  for select to authenticated using (user_id = (select auth.uid()));
create policy "push: registra os seus" on public.push_tokens
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "push: atualiza os seus" on public.push_tokens
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "push: apaga os seus" on public.push_tokens
  for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.push_tokens from anon;

-- Registra o aparelho para a conta logada (se o aparelho era de outra conta, passa para esta).
create function public.register_push_token(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  insert into public.push_tokens (token, user_id, platform, updated_at)
  values (p_token, auth.uid(), p_platform, now())
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;
revoke execute on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;

-- Caixa de saída (o pescador lê as suas; só o servidor escreve).
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('like', 'follow', 'ranking', 'fishery_approved')),
  ref text,
  title text not null,
  body text not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
create policy "notifications: lê as suas" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.notifications from anon, authenticated;
revoke all on public.notifications from anon;

-- Enfileira uma notificação respeitando: não para si mesmo, pescador com notificações ligadas e
-- não banido, sem bloqueio entre os dois e no máximo uma por (tipo, referência) a cada 10 min.
create function public.enqueue_notification(
  p_user uuid, p_actor uuid, p_kind text, p_ref text, p_title text, p_body text, p_data jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null or p_user = p_actor then
    return;
  end if;
  if not exists (select 1 from public.users u where u.id = p_user and u.notify and u.banned_at is null) then
    return;
  end if;
  if p_actor is not null and exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = p_user and b.blocked_id = p_actor) or (b.blocker_id = p_actor and b.blocked_id = p_user)
  ) then
    return;
  end if;
  if exists (
    select 1 from public.notifications n
    where n.user_id = p_user and n.kind = p_kind and n.ref is not distinct from p_ref
      and n.created_at > now() - interval '10 minutes'
  ) then
    return;
  end if;
  insert into public.notifications (user_id, kind, ref, title, body, data)
  values (p_user, p_kind, p_ref, p_title, p_body, coalesce(p_data, '{}'));
end;
$$;

-- Manda para o Expo Push (todos os aparelhos do pescador).
create function public.send_notification_push() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_messages jsonb;
begin
  select jsonb_agg(jsonb_build_object(
           'to', t.token, 'title', new.title, 'body', new.body, 'data', new.data,
           'sound', 'default', 'channelId', 'default'))
  into v_messages
  from public.push_tokens t where t.user_id = new.user_id;
  if v_messages is null or to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then
    return new;
  end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)'
    using 'https://exp.host/--/api/v2/push/send', v_messages,
          '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb;
  update public.notifications set sent_at = now() where id = new.id;
  return new;
end;
$$;

create trigger notifications_send after insert on public.notifications
  for each row execute function public.send_notification_push();

-- Nome da espécie no idioma do pescador.
create function public.species_label(p_species text, p_locale text) returns text
language sql stable security definer set search_path = '' as $$
  select case p_locale when 'es' then s.name_es when 'en' then s.name_en else s.name_pt end
  from public.fish_species s where s.id = p_species;
$$;

-- Curtiram sua captura.
create function public.notify_like() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid;
  v_species text;
  v_locale text;
  v_actor text;
begin
  select c.user_id, c.species_id into v_owner, v_species from public.catches c where c.id = new.catch_id;
  select u.locale into v_locale from public.users u where u.id = v_owner;
  select u.name into v_actor from public.users u where u.id = new.user_id;
  perform public.enqueue_notification(
    v_owner, new.user_id, 'like', new.catch_id::text, 'fishingdex',
    case v_locale
      when 'es' then v_actor || ' le dio me gusta a tu captura de ' || public.species_label(v_species, 'es')
      when 'en' then v_actor || ' liked your ' || public.species_label(v_species, 'en') || ' catch'
      else v_actor || ' curtiu sua captura de ' || public.species_label(v_species, 'pt') end,
    jsonb_build_object('url', '/catch/' || new.catch_id));
  return new;
end;
$$;
create trigger likes_notify after insert on public.likes
  for each row execute function public.notify_like();

-- Começaram a seguir você.
create function public.notify_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_locale text;
  v_actor text;
begin
  select u.locale into v_locale from public.users u where u.id = new.followee_id;
  select u.name into v_actor from public.users u where u.id = new.follower_id;
  perform public.enqueue_notification(
    new.followee_id, new.follower_id, 'follow', new.follower_id::text, 'fishingdex',
    case v_locale
      when 'es' then v_actor || ' empezó a seguirte'
      when 'en' then v_actor || ' started following you'
      else v_actor || ' começou a seguir você' end,
    jsonb_build_object('url', '/u/' || new.follower_id));
  return new;
end;
$$;
create trigger follows_notify after insert on public.follows
  for each row execute function public.notify_follow();

-- Passaram você no topo do ranking do mês (espécie + país), só para captura que entra no ranking.
create function public.notify_ranking() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_author public.users%rowtype;
  v_leader uuid;
  v_leader_size real;
  v_locale text;
begin
  if new.is_private or new.photo_url is null then
    return new;
  end if;
  select * into v_author from public.users u where u.id = new.user_id;
  if v_author.plan <> 'pro' or v_author.country is null then
    return new;
  end if;
  select c.user_id, c.size_cm into v_leader, v_leader_size
  from public.catches c
  join public.users u on u.id = c.user_id
  where c.species_id = new.species_id
    and c.id <> new.id
    and c.is_private = false and c.photo_url is not null
    and u.plan = 'pro' and u.banned_at is null and u.country = v_author.country
    and c.caught_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc'
    and (select count(*) from public.reports r where r.catch_id = c.id) < 3
  order by c.size_cm desc, c.caught_at asc
  limit 1;
  if v_leader is null or v_leader = new.user_id or new.size_cm <= v_leader_size then
    return new;
  end if;
  select u.locale into v_locale from public.users u where u.id = v_leader;
  perform public.enqueue_notification(
    v_leader, new.user_id, 'ranking', new.species_id, 'fishingdex',
    case v_locale
      when 'es' then v_author.name || ' te superó en el ranking del mes de ' || public.species_label(new.species_id, 'es')
      when 'en' then v_author.name || ' passed you in this month''s ' || public.species_label(new.species_id, 'en') || ' ranking'
      else v_author.name || ' passou você no ranking do mês de ' || public.species_label(new.species_id, 'pt') end,
    jsonb_build_object('url', '/ranking'));
  return new;
end;
$$;
create trigger catches_notify_ranking after insert on public.catches
  for each row execute function public.notify_ranking();

-- Pesqueiro aprovado na moderação.
create function public.notify_fishery_approved() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_locale text;
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    select u.locale into v_locale from public.users u where u.id = new.owner_id;
    perform public.enqueue_notification(
      new.owner_id, null, 'fishery_approved', new.id::text, 'fishingdex',
      case v_locale
        when 'es' then 'Tu pesquero ' || new.name || ' fue aprobado y ya aparece en el mapa'
        when 'en' then 'Your fishing spot ' || new.name || ' was approved and is on the map'
        else 'Seu pesqueiro ' || new.name || ' foi aprovado e já aparece no mapa' end,
      jsonb_build_object('url', '/fisheries/' || new.id));
  end if;
  return new;
end;
$$;
create trigger fisheries_notify_approved after update of status on public.fisheries
  for each row execute function public.notify_fishery_approved();

revoke execute on function public.enqueue_notification(uuid, uuid, text, text, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.send_notification_push() from public, anon, authenticated;
revoke execute on function public.species_label(text, text) from public, anon, authenticated;
revoke execute on function public.notify_like() from public, anon, authenticated;
revoke execute on function public.notify_follow() from public, anon, authenticated;
revoke execute on function public.notify_ranking() from public, anon, authenticated;
revoke execute on function public.notify_fishery_approved() from public, anon, authenticated;
