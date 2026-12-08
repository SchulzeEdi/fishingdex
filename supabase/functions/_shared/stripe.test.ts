import { describe, expect, it } from 'vitest';

import { partnerChangeFromEvent, subscriptionPeriodEnd } from './stripe';

const FISHERY = '0b6f2c3e-1d2a-4b5c-8d9e-0f1a2b3c4d5e';

describe('partnerChangeFromEvent', () => {
  it('checkout concluído liga a assinatura ao pesqueiro do link', () => {
    const change = partnerChangeFromEvent({
      type: 'checkout.session.completed',
      data: {
        object: {
          mode: 'subscription',
          subscription: 'sub_1',
          client_reference_id: FISHERY,
          customer: 'cus_1',
        },
      },
    });
    expect(change).toEqual({
      subscriptionId: 'sub_1',
      fisheryId: FISHERY,
      customerId: 'cus_1',
      status: null,
      periodEnd: null,
      needsSubscription: true,
    });
  });

  it('ignora checkout sem pesqueiro válido ou que não é assinatura', () => {
    const base = { mode: 'subscription', subscription: 'sub_1', client_reference_id: 'x' };
    expect(
      partnerChangeFromEvent({ type: 'checkout.session.completed', data: { object: base } }),
    ).toBeNull();
    expect(
      partnerChangeFromEvent({
        type: 'checkout.session.completed',
        data: { object: { ...base, mode: 'payment', client_reference_id: FISHERY } },
      }),
    ).toBeNull();
  });

  it('fatura paga: assinatura no formato antigo e no novo', () => {
    expect(
      partnerChangeFromEvent({
        type: 'invoice.paid',
        data: { object: { subscription: 'sub_2', customer: 'cus_2' } },
      })?.subscriptionId,
    ).toBe('sub_2');
    expect(
      partnerChangeFromEvent({
        type: 'invoice.paid',
        data: { object: { parent: { subscription_details: { subscription: 'sub_3' } } } },
      })?.subscriptionId,
    ).toBe('sub_3');
    expect(partnerChangeFromEvent({ type: 'invoice.paid', data: { object: {} } })).toBeNull();
  });

  it('assinatura atualizada/cancelada traz status e fim do período', () => {
    const change = partnerChangeFromEvent({
      type: 'customer.subscription.deleted',
      data: {
        object: {
          id: 'sub_4',
          customer: { id: 'cus_4' },
          status: 'canceled',
          current_period_end: 1767225600,
        },
      },
    });
    expect(change).toMatchObject({
      subscriptionId: 'sub_4',
      customerId: 'cus_4',
      status: 'canceled',
      needsSubscription: false,
    });
    expect(change?.periodEnd).toBe('2026-01-01T00:00:00.000Z');
    expect(partnerChangeFromEvent({ type: 'customer.created', data: { object: {} } })).toBeNull();
    expect(
      partnerChangeFromEvent({ type: 'customer.subscription.updated', data: { object: {} } }),
    ).toBeNull();
  });
});

describe('subscriptionPeriodEnd', () => {
  it('usa o período do item (API nova) e cai no da assinatura (API antiga)', () => {
    expect(subscriptionPeriodEnd({ items: { data: [{ current_period_end: 1767225600 }] } })).toBe(
      '2026-01-01T00:00:00.000Z',
    );
    expect(subscriptionPeriodEnd({ current_period_end: 1767225600 })).toBe(
      '2026-01-01T00:00:00.000Z',
    );
    expect(subscriptionPeriodEnd({})).toBeNull();
  });
});
