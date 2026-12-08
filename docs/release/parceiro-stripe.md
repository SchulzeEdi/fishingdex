# Plano Parceiro pelo Stripe (CHG-015): configuração

1. **Conta Stripe** (stripe.com, Brasil, dados do MEI e conta bancária para receber). Ativar a conta.
2. **Produto** "fishingdex Parceiro" com dois preços recorrentes: R$ 79/mês e R$ 790/ano.
   (Fora do Brasil: preço em USD, US$ 29/mês, se quiser vender lá.)
3. **Links de pagamento** (Payment Links) — um mensal e um anual. Em "Após o pagamento", deixar a
   página padrão de confirmação.
4. **Portal do cliente** (Settings › Billing › Customer portal): ativar e copiar o link de login.
5. **Webhook** (Developers › Webhooks › Add endpoint):
   - URL: `https://mfikwhzvkwdthfraghad.supabase.co/functions/v1/stripe-webhook`
   - Eventos: `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`,
     `customer.subscription.deleted`
   - Copiar o "Signing secret" (`whsec_...`).
6. **Segredos da função** (rodados pelo dono, no terminal):
   `npx supabase secrets set STRIPE_SECRET_KEY=sk_live_... STRIPE_WEBHOOK_SECRET=whsec_...`
7. **Publicar a função**: `npx supabase functions deploy stripe-webhook --no-verify-jwt`
   (o Stripe chama sem login; a segurança é a assinatura do evento).
8. **Links no site** (variáveis da Vercel; são públicos):
   `EXPO_PUBLIC_PARTNER_MONTHLY_URL`, `EXPO_PUBLIC_PARTNER_YEARLY_URL`,
   `EXPO_PUBLIC_PARTNER_PORTAL_URL` → novo deploy do site.
9. Testar no modo de teste do Stripe (cartão 4242 4242 4242 4242) antes de usar as chaves "live".
