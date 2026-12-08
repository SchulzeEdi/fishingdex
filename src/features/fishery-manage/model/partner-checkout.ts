/** Período do plano Parceiro vendido pelo link de pagamento do Stripe (CHG-015). */
export type PartnerPeriod = 'monthly' | 'yearly';

/**
 * Link de pagamento do Stripe com o pesqueiro (client_reference_id — o webhook usa para ativar o
 * Parceiro certo) e o e-mail já preenchido. null = link não configurado no build.
 */
export function partnerCheckoutUrl(
  base: string,
  fisheryId: string,
  email?: string | null,
): string | null {
  if (!base.startsWith('https://')) return null;
  const url = new URL(base);
  url.searchParams.set('client_reference_id', fisheryId);
  if (email) url.searchParams.set('prefilled_email', email);
  return url.toString();
}
