-- CHG-015: cobrança automática do plano Parceiro (Stripe). Aditiva.
-- O webhook do Stripe (função stripe-webhook, service role) grava a assinatura e estende o
-- "Parceiro até" do pesqueiro até o fim do período pago.

create table public.partner_subscriptions (
  stripe_subscription_id text primary key,
  fishery_id uuid not null references public.fisheries (id) on delete cascade,
  stripe_customer_id text,
  status text not null,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);
create index partner_subscriptions_fishery_idx on public.partner_subscriptions (fishery_id);
alter table public.partner_subscriptions enable row level security;
create policy "partner_subscriptions: dono lê as suas" on public.partner_subscriptions
  for select to authenticated
  using (exists (select 1 from public.fisheries f where f.id = fishery_id and f.owner_id = (select auth.uid())));
revoke all on public.partner_subscriptions from anon;
revoke insert, update, delete on public.partner_subscriptions from authenticated;

-- Só o servidor (service role). Assinatura em dia estende o Parceiro até o fim do período pago;
-- cancelada ou vencida não tira o que já foi pago.
create function public.apply_partner_subscription(
  p_subscription text, p_fishery uuid, p_customer text, p_status text, p_period_end timestamptz
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_fishery uuid := p_fishery;
begin
  if v_fishery is null then
    select fishery_id into v_fishery from public.partner_subscriptions
    where stripe_subscription_id = p_subscription;
    if v_fishery is null then
      return;
    end if;
  end if;
  insert into public.partner_subscriptions (stripe_subscription_id, fishery_id, stripe_customer_id, status, current_period_end, updated_at)
  values (p_subscription, v_fishery, p_customer, p_status, p_period_end, now())
  on conflict (stripe_subscription_id) do update set
    status = excluded.status,
    stripe_customer_id = coalesce(excluded.stripe_customer_id, public.partner_subscriptions.stripe_customer_id),
    current_period_end = coalesce(excluded.current_period_end, public.partner_subscriptions.current_period_end),
    updated_at = now();
  if p_status in ('active', 'trialing') and p_period_end is not null and p_period_end > now() then
    update public.fisheries
    set partner_until = greatest(coalesce(partner_until, now()), p_period_end)
    where id = v_fishery and status = 'approved';
  end if;
end;
$$;

revoke execute on function public.apply_partner_subscription(text, uuid, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_partner_subscription(text, uuid, text, text, timestamptz) to service_role;
