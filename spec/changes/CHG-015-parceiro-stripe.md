# CHG-015 — Cobrança automática do plano Parceiro (Stripe)

- **Data:** 2026-12-11
- **Artefato afetado:** CHG-006 (pesqueiros) + `spec/monetization.md` (B2B) + ADR-0004 (pagamentos)
  + modelo de dados
- **Tipo:** emenda in-place (fecha DT-12)
- **Origem da mudança:** pedido do fundador — "faça tudo" (hoje o Parceiro é ativado à mão).

## O que muda
- **Assinar pelo site**: em fishingdex.app › Meu pesqueiro (pesqueiro aprovado), botões **Assinar
  mensal / anual** abrem o link de pagamento do Stripe com o pesqueiro (`client_reference_id`) e o
  e-mail preenchidos. Parceiro ativo vê **Gerenciar assinatura** (portal do cliente do Stripe).
- **Ativa e renova sozinho**: a Edge Function `stripe-webhook` (assinatura conferida com
  `STRIPE_WEBHOOK_SECRET`) recebe checkout concluído, fatura paga e assinatura
  atualizada/cancelada e chama `apply_partner_subscription` (service role), que estende o
  "Parceiro até" até o fim do período pago. Cancelada/vencida não tira o que já foi pago; pesqueiro
  em análise não vira Parceiro.
- **App Android**: só o aviso "assine pelo site" (sem link) — a venda é fora da Google Play.
- A ativação manual do admin continua (Pix ou cortesia).
- **Banco**: `partner_subscriptions` (dono lê as suas) e `apply_partner_subscription`.

## Impacto
- `supabase/functions/_shared/stripe.ts` (+ teste), `supabase/functions/stripe-webhook`,
  `features/fishery-manage` (`partnerCheckoutUrl` + teste), Meu pesqueiro, `parceiros.html`; pt/es/en.
- Migration aditiva `20261211120000_partner_billing.sql` + `supabase/tests/08_partner_billing.sql`.
- Configuração externa (`docs/release/parceiro-stripe.md`): conta Stripe, produto e links,
  webhook, segredos da função e links públicos no build do site.

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-08 ("faça tudo")
