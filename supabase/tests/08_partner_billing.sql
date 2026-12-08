-- Testes da cobrança do plano Parceiro pelo Stripe (CHG-015). Roda depois do shim + migrations.
-- D = dono do pesqueiro, O = outro usuário.
\set ON_ERROR_STOP 1
\set d 'c8c8c8c8-0000-0000-0000-000000000001'
\set o 'c8c8c8c8-0000-0000-0000-000000000002'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'d', 'dono8@test.dev', '{"name":"Dono8","country":"BR"}'),
  (:'o', 'outro8@test.dev', '{"name":"Outro8","country":"BR"}');
insert into public.fisheries (id, owner_id, name, lat, lng, status) values
  ('c8c8c8c8-2222-0000-0000-000000000001', :'d', 'Lagoa Paga', -27.0, -49.0, 'approved'),
  ('c8c8c8c8-2222-0000-0000-000000000002', :'d', 'Lagoa Pendente', -27.0, -49.0, 'pending');

-- O app (logado) não ativa Parceiro sozinho
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'d')::text, true);
do $$ begin
  begin
    perform public.apply_partner_subscription('sub_x', 'c8c8c8c8-2222-0000-0000-000000000001', null, 'active', now() + interval '1 month');
    raise exception 'esperava sem permissão';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;

-- ===================== Webhook (service role) =====================
begin;
set local role service_role;
-- checkout: liga a assinatura ao pesqueiro e ativa até o fim do período
select public.apply_partner_subscription('sub_1', 'c8c8c8c8-2222-0000-0000-000000000001', 'cus_1', 'active', now() + interval '30 days');
-- fatura da renovação: acha o pesqueiro pela assinatura e estende
select public.apply_partner_subscription('sub_1', null, null, 'active', now() + interval '60 days');
-- pesqueiro em análise não vira Parceiro
select public.apply_partner_subscription('sub_2', 'c8c8c8c8-2222-0000-0000-000000000002', 'cus_1', 'active', now() + interval '30 days');
-- assinatura desconhecida sem pesqueiro: ignora
select public.apply_partner_subscription('sub_desconhecida', null, null, 'active', now() + interval '30 days');
commit;

do $$ begin
  assert (select partner_until from public.fisheries where id = 'c8c8c8c8-2222-0000-0000-000000000001')
         between now() + interval '59 days' and now() + interval '61 days', 'renovação estende';
  assert (select partner_until from public.fisheries where id = 'c8c8c8c8-2222-0000-0000-000000000002') is null,
    'em análise não vira Parceiro';
  assert not exists (select 1 from public.partner_subscriptions where stripe_subscription_id = 'sub_desconhecida');
  assert (select stripe_customer_id from public.partner_subscriptions where stripe_subscription_id = 'sub_1') = 'cus_1',
    'cliente do checkout continua';
end $$;

-- Cancelada não tira o que já foi pago
begin;
set local role service_role;
select public.apply_partner_subscription('sub_1', null, null, 'canceled', now() + interval '60 days');
commit;
do $$ begin
  assert (select partner_until from public.fisheries where id = 'c8c8c8c8-2222-0000-0000-000000000001') > now() + interval '59 days';
  assert (select status from public.partner_subscriptions where stripe_subscription_id = 'sub_1') = 'canceled';
end $$;

-- Dono lê as assinaturas dos seus pesqueiros; outro não
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'d')::text, true);
do $$ begin
  assert (select count(*) from public.partner_subscriptions) = 2, 'dono vê as suas';
  begin
    insert into public.partner_subscriptions (stripe_subscription_id, fishery_id, status)
    values ('sub_falsa', 'c8c8c8c8-2222-0000-0000-000000000001', 'active');
    raise exception 'esperava sem insert';
  exception when insufficient_privilege then null;
  end;
end $$;
commit;
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'o')::text, true);
do $$ begin
  assert (select count(*) from public.partner_subscriptions) = 0, 'outro não vê';
end $$;
commit;

\echo 'OK: cobrança do Parceiro'
