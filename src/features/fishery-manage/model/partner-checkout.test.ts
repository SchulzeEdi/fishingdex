import { describe, expect, it } from 'vitest';

import { partnerCheckoutUrl } from './partner-checkout';

describe('partnerCheckoutUrl', () => {
  it('leva o pesqueiro e o e-mail para o link do Stripe', () => {
    const url = partnerCheckoutUrl('https://buy.stripe.com/abc123', 'f-1', 'dono@lagoa.com');
    expect(url).toBe(
      'https://buy.stripe.com/abc123?client_reference_id=f-1&prefilled_email=dono%40lagoa.com',
    );
  });

  it('sem e-mail só leva o pesqueiro; sem link configurado devolve null', () => {
    expect(partnerCheckoutUrl('https://buy.stripe.com/abc123', 'f-1')).toBe(
      'https://buy.stripe.com/abc123?client_reference_id=f-1',
    );
    expect(partnerCheckoutUrl('', 'f-1')).toBeNull();
  });
});
