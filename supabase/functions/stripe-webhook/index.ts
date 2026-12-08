// Webhook do Stripe (CHG-015): pagamento do plano Parceiro ativa e renova o pesqueiro sozinho.
// Autenticado pela assinatura do Stripe (STRIPE_WEBHOOK_SECRET); grava com a service role.
import Stripe from 'npm:stripe@17';

import { adminClient, json } from '../_shared/admin.ts';
import {
  partnerChangeFromEvent,
  subscriptionPeriodEnd,
  type StripeEvent,
} from '../_shared/stripe.ts';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  apiVersion: '2024-12-18.acacia',
});
const cryptoProvider = Stripe.createSubtleCryptoProvider();

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  const signature = req.headers.get('stripe-signature');
  if (!secret || !signature) return json({ error: 'unauthorized' }, 401);

  let event: StripeEvent;
  try {
    const body = await req.text();
    event = (await stripe.webhooks.constructEventAsync(
      body,
      signature,
      secret,
      undefined,
      cryptoProvider,
    )) as unknown as StripeEvent;
  } catch {
    return json({ error: 'invalid_signature' }, 400);
  }

  const change = partnerChangeFromEvent(event);
  if (!change) return json({ ok: true, ignored: event.type });

  try {
    let { status, periodEnd, customerId } = change;
    if (change.needsSubscription) {
      const sub = (await stripe.subscriptions.retrieve(change.subscriptionId)) as unknown as Record<
        string,
        unknown
      >;
      status = typeof sub.status === 'string' ? sub.status : null;
      periodEnd = subscriptionPeriodEnd(sub);
      customerId = customerId ?? (typeof sub.customer === 'string' ? sub.customer : null);
    }
    const { error } = await adminClient().rpc('apply_partner_subscription', {
      p_subscription: change.subscriptionId,
      p_fishery: change.fisheryId,
      p_customer: customerId,
      p_status: status ?? 'unknown',
      p_period_end: periodEnd,
    });
    if (error) throw error;
  } catch (e) {
    console.error('stripe-webhook', e);
    // 500 = o Stripe tenta de novo depois.
    return json({ error: 'save_failed' }, 500);
  }
  return json({ ok: true });
});
