// Eventos do Stripe → assinatura do plano Parceiro (CHG-015). TypeScript puro (sem Deno/Node):
// usado pela Edge Function stripe-webhook e testado no vitest. Aceita o formato antigo e o novo
// da API do Stripe (período no item da assinatura; assinatura da fatura em parent).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface StripeEvent {
  type: string;
  data: { object: Record<string, unknown> };
}

/** O que o banco precisa saber (apply_partner_subscription). */
export interface PartnerChange {
  subscriptionId: string;
  /** Pesqueiro (client_reference_id do link de pagamento); null = descobrir pela assinatura. */
  fisheryId: string | null;
  customerId: string | null;
  status: string | null;
  periodEnd: string | null;
  /** A assinatura precisa ser lida no Stripe para saber status e período. */
  needsSubscription: boolean;
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
const idOf = (v: unknown): string | null =>
  str(v) ?? (v && typeof v === 'object' ? str((v as { id?: unknown }).id) : null);

/** Fim do período pago: no item (API nova) ou na própria assinatura (API antiga). */
export function subscriptionPeriodEnd(sub: Record<string, unknown>): string | null {
  const items =
    (sub.items as { data?: { current_period_end?: unknown }[] } | undefined)?.data ?? [];
  const fromItem = items.map((i) => i.current_period_end).find((v) => typeof v === 'number');
  const seconds = typeof fromItem === 'number' ? fromItem : sub.current_period_end;
  return typeof seconds === 'number' ? new Date(seconds * 1000).toISOString() : null;
}

/** Traduz o evento; null = evento que não interessa. */
export function partnerChangeFromEvent(event: StripeEvent): PartnerChange | null {
  const o = event.data.object;
  switch (event.type) {
    case 'checkout.session.completed': {
      if (o.mode !== 'subscription') return null;
      const subscriptionId = idOf(o.subscription);
      const fisheryId = str(o.client_reference_id);
      if (!subscriptionId || !fisheryId || !UUID.test(fisheryId)) return null;
      return {
        subscriptionId,
        fisheryId,
        customerId: idOf(o.customer),
        status: null,
        periodEnd: null,
        needsSubscription: true,
      };
    }
    case 'invoice.paid': {
      const parent = o.parent as { subscription_details?: { subscription?: unknown } } | undefined;
      const subscriptionId =
        idOf(o.subscription) ?? idOf(parent?.subscription_details?.subscription);
      if (!subscriptionId) return null;
      return {
        subscriptionId,
        fisheryId: null,
        customerId: idOf(o.customer),
        status: null,
        periodEnd: null,
        needsSubscription: true,
      };
    }
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const subscriptionId = idOf(o.id);
      if (!subscriptionId) return null;
      return {
        subscriptionId,
        fisheryId: null,
        customerId: idOf(o.customer),
        status: str(o.status),
        periodEnd: subscriptionPeriodEnd(o),
        needsSubscription: false,
      };
    }
    default:
      return null;
  }
}
