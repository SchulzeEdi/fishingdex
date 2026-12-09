# Pesqueiros (CHG-006) — como operar

Pesque-pague, pesca esportiva e camping. Cadastro **Básico grátis** (moderado) e plano
**Parceiro** (R$ 79/mês · US$ 29/mês) vendido **fora do app** — ver
`spec/changes/CHG-006-pesqueiros-pesque-pague.md`.

## Estado

| Item | Situação |
|---|---|
| Migration `20261202120000_fisheries_marketplace.sql` | **aplicada em produção** em 2026-12-02 (testada antes com `npm run db:test:supabase`) |
| Admin (você) | **feito** (edersonschulze@gmail.com) |
| Smoke no Supabase real | **25/25 ok** em 2026-12-02 — `node --env-file=.env scripts/e2e/fisheries-smoke.mjs` (cria e apaga 2 contas de teste) |
| Site | **no ar** (PR #30): `fishingdex.app/fisheries`, fichas `fishingdex.app/fisheries/<id>` e `fishingdex.app/parceiros.html` |
| App Android | **build 10** gerado (EAS `9b80a74a`) e testado no emulador a partir do próprio AAB (bundletool → APK universal): abre sem crash, pedido de localização "durante o uso", busca no servidor ok. Segurança dos dados atualizada (localização + telefone), salva sem enviar. **No teste interno desde 2026-12-02 17:04** (lista `fishingdex-testadores`). Produção: a partir de ~04/12 |
| Ranking por pesqueiro e denúncia (CHG-007) | migration `20261202140000_fishery_ranking_reports.sql` |

## Virar admin (uma vez)

Depois de aplicar a migration, rode no SQL Editor do Supabase (ou `npx supabase db query --remote`),
trocando pelo e-mail da sua conta no app:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'SEU-EMAIL-DO-APP'
on conflict do nothing;
```

Aparece **Perfil › Moderar pesqueiros** no app (e no site, logado).

## Rotina

- **Moderar:** Perfil › Moderar pesqueiros › "Em análise" › Aprovar ou Recusar. Recusado que o dono
  edita volta sozinho para "Em análise".
- **Vender o Parceiro:** o dono fala com você (e-mail/WhatsApp, ou pela página de Parceiros). Recebeu
  o Pix/cartão → Moderar pesqueiros › "Publicados" › **Parceiro +1 mês** ou **+12 meses** (soma ao que
  já tinha). **Encerrar Parceiro** corta na hora. Ao vencer, volta para o Básico sozinho.
- **Números do dono:** visitas e cliques (WhatsApp/Como chegar) dos últimos 30 dias, pessoas únicas
  por dia, só usuários logados; o próprio dono não conta. Mais as capturas marcadas no pesqueiro.
- **Ranking do pesqueiro:** quem registra a captura pode marcar o pesqueiro; o ranking aparece na
  ficha de todo pesqueiro aprovado, Básico ou Parceiro (D-17, T-18), com os recortes mês (padrão),
  ano e sempre. Não é benefício do Parceiro. Captura privada nunca fica ligada ao pesqueiro.
- **Denúncias:** "Denunciar pesqueiro" na ficha. Na moderação, os denunciados aparecem no topo com a
  contagem; abra a ficha, confira e recuse se for o caso.

## Por que o app não vende o Parceiro

A política de pagamentos da Google Play exige o faturamento da Play para "recursos ou serviços no
app" e proíbe levar o usuário a outro meio de pagamento; ela não isenta claramente serviço B2B. Para
não arriscar a aprovação, o app Android **não mostra preço, botão nem link** de contratação — só o
plano atual. No site (web) aparece o link "Conhecer o plano Parceiro". Checkout automático (Stripe
com Pix) fica para quando houver volume (DT-12).

## Checklist do build com pesqueiros na Play

1. Build novo (`npm run build:aab`) e teste no emulador antes (regra do RETRO-007).
2. **Segurança dos dados:** declarar **Localização aproximada** e **Localização precisa** — coletadas,
   opcionais, finalidade "Funcionalidade do app", não compartilhadas com terceiros.
3. Conferir que a Play não pede declaração de permissão especial (o app só pede localização "durante
   o uso"; nada em segundo plano, sem serviço em primeiro plano).
4. Política de Privacidade e Termos já falam de localização e pesqueiros (fishingdex.app/privacy.html
   e /terms.html, atualizados em 02/12/2026).
5. Notas da versão: "Pesqueiros: encontre pesque-pague, pesca esportiva e camping perto de você."
