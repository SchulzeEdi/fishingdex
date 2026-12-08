-- Testes das notificações push (CHG-014). Roda depois do shim + migrations. Sem pg_net: só grava.
-- N = recebe (Pro, BR, espanhol), M = age (Pro, BR), A = admin.
\set ON_ERROR_STOP 1
\set n 'b7b7b7b7-0000-0000-0000-000000000001'
\set m 'b7b7b7b7-0000-0000-0000-000000000002'
\set a 'b7b7b7b7-0000-0000-0000-000000000003'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'n', 'n7@test.dev', '{"name":"Nora","country":"BR"}'),
  (:'m', 'm7@test.dev', '{"name":"Mauro","country":"BR"}'),
  (:'a', 'a7@test.dev', '{"name":"Admin7","country":"BR"}');
update public.users set plan = 'pro' where id in (:'n', :'m');
update public.users set locale = 'es' where id = :'n';
insert into public.admins (user_id) values (:'a') on conflict do nothing;

-- Pacu do mês de N (a maior do Brasil até agora)
insert into public.catches (id, user_id, species_id, size_cm, photo_url) values
  ('b7b7b7b7-1111-0000-0000-000000000001', :'n', 'pacu', 50, 'https://x/n.jpg');
insert into public.fisheries (id, owner_id, name, lat, lng) values
  ('b7b7b7b7-2222-0000-0000-000000000001', :'n', 'Lagoa da Nora', -27.0, -49.0);

-- ===================== N registra o aparelho e lê as próprias =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'n')::text, true);
do $$ begin
  insert into public.push_tokens (token, platform) values ('ExponentPushToken[nora-aparelho]', 'android');
  begin
    insert into public.push_tokens (token, user_id, platform)
    values ('ExponentPushToken[outro]', 'b7b7b7b7-0000-0000-0000-000000000002', 'android');
    raise exception 'esperava RLS (token de outro)';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.notifications (user_id, kind, title, body) values (auth.uid(), 'like', 'x', 'y');
    raise exception 'esperava sem insert em notifications';
  exception when insufficient_privilege then null;
  end;
  update public.users set notify = true, locale = 'es' where id = auth.uid();
  -- o mesmo aparelho registrado de novo só atualiza
  perform public.register_push_token('ExponentPushToken[nora-aparelho]', 'android');
  assert (select count(*) from public.push_tokens) = 1;
end $$;
commit;

-- O aparelho passa para outra conta quando ela entra nele
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'m')::text, true);
select public.register_push_token('ExponentPushToken[aparelho-compartilhado]', 'android');
commit;
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'n')::text, true);
select public.register_push_token('ExponentPushToken[aparelho-compartilhado]', 'android');
do $$ begin
  assert (select count(*) from public.push_tokens) = 2, 'N tem os dois aparelhos agora';
end $$;
commit;

-- ===================== M curte, segue e passa N no ranking =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'m')::text, true);
insert into public.likes (catch_id) values ('b7b7b7b7-1111-0000-0000-000000000001');
delete from public.likes where catch_id = 'b7b7b7b7-1111-0000-0000-000000000001';
insert into public.likes (catch_id) values ('b7b7b7b7-1111-0000-0000-000000000001');
insert into public.follows (follower_id, followee_id) values (auth.uid(), 'b7b7b7b7-0000-0000-0000-000000000001');
insert into public.catches (species_id, size_cm, photo_url) values ('pacu', 60, 'https://x/m.jpg');
-- privada não conta para o ranking
insert into public.catches (species_id, size_cm, photo_url, is_private) values ('pacu', 70, 'https://x/m2.jpg', true);
do $$ begin
  assert (select count(*) from public.notifications) = 0, 'M não lê as notificações de N';
end $$;
commit;

do $$
declare
  v_like text;
begin
  assert (select count(*) from public.notifications
          where user_id = 'b7b7b7b7-0000-0000-0000-000000000001' and kind = 'like') = 1,
    'curtir de novo em 10 min não repete';
  select body into v_like from public.notifications
  where user_id = 'b7b7b7b7-0000-0000-0000-000000000001' and kind = 'like';
  assert v_like = 'Mauro le dio me gusta a tu captura de Pacú', 'texto no idioma de N: ' || v_like;
  assert exists (select 1 from public.notifications
                 where user_id = 'b7b7b7b7-0000-0000-0000-000000000001' and kind = 'follow'
                   and data ->> 'url' = '/u/b7b7b7b7-0000-0000-0000-000000000002');
  assert (select count(*) from public.notifications
          where user_id = 'b7b7b7b7-0000-0000-0000-000000000001' and kind = 'ranking') = 1,
    'passou no ranking (só a pública)';
  assert not exists (select 1 from public.notifications where user_id = 'b7b7b7b7-0000-0000-0000-000000000002'),
    'quem age não recebe';
end $$;

-- ===================== Notificações desligadas e bloqueio =====================
update public.users set notify = false where id = 'b7b7b7b7-0000-0000-0000-000000000001';
insert into public.catches (user_id, species_id, size_cm, photo_url)
values ('b7b7b7b7-0000-0000-0000-000000000001', 'pacu', 55, 'https://x/n2.jpg');
insert into public.likes (user_id, catch_id)
values ('b7b7b7b7-0000-0000-0000-000000000002', (select id from public.catches where photo_url = 'https://x/n2.jpg'));
do $$ begin
  assert (select count(*) from public.notifications
          where user_id = 'b7b7b7b7-0000-0000-0000-000000000001' and kind = 'like') = 1,
    'notificações desligadas não recebem';
end $$;
update public.users set notify = true where id = 'b7b7b7b7-0000-0000-0000-000000000001';
insert into public.user_blocks (blocker_id, blocked_id)
values ('b7b7b7b7-0000-0000-0000-000000000001', 'b7b7b7b7-0000-0000-0000-000000000002');
delete from public.likes where user_id = 'b7b7b7b7-0000-0000-0000-000000000002';
delete from public.notifications where user_id = 'b7b7b7b7-0000-0000-0000-000000000001' and kind = 'like';
insert into public.likes (user_id, catch_id)
values ('b7b7b7b7-0000-0000-0000-000000000002', 'b7b7b7b7-1111-0000-0000-000000000001');
do $$ begin
  assert not exists (select 1 from public.notifications
                     where user_id = 'b7b7b7b7-0000-0000-0000-000000000001' and kind = 'like'),
    'bloqueado não notifica';
end $$;

-- ===================== Pesqueiro aprovado =====================
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'a')::text, true);
select public.admin_set_fishery_status('b7b7b7b7-2222-0000-0000-000000000001', 'approved');
commit;
do $$ begin
  assert exists (select 1 from public.notifications
                 where user_id = 'b7b7b7b7-0000-0000-0000-000000000001' and kind = 'fishery_approved'
                   and body like 'Tu pesquero Lagoa da Nora%'),
    'aprovação avisa o dono';
end $$;

-- anon
begin;
set local role anon;
do $$ begin
  begin
    perform * from public.push_tokens;
    raise exception 'anon não vê tokens';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

\echo 'OK: notificações push'
