# CHG-005 — Modelo híbrido: Free com anúncios + Pro sem anúncios

- **Data:** 2026-11-29
- **Artefato afetado:** PRD-V1-01 (D-9) + `spec/monetization.md`
- **Tipo:** emenda in-place
- **Origem da mudança:** pedido do fundador — monetizar quem não paga com anúncios, mantendo a
  assinatura ("faz o modelo híbrido").

## O que muda
- **D-9 (antes):** Free = 3 capturas/mês, isolado (não vê feed nem ranking); Pro = tudo.
- **D-9 (agora):**
  - **Free** vê feed e ranking **com anúncios** (AdMob: nativo no feed/ranking, banner na Dex e
    no Perfil); 3 capturas/mês **+ até 3 extras** assistindo vídeo recompensado (limites no
    servidor: 3/mês, 30 s entre vídeos). Continua sem aparecer para os outros.
  - **Pro** = sem anúncios, capturas ilimitadas e aparecer no feed/ranking da comunidade.
- **Monetização:** receita de anúncios (AdMob) soma à assinatura (RevenueCat/Play Billing).

## Por que
Anúncios só rendem com escala, mas transformam o Free em receita e dão um motivo a mais para
assinar ("remover anúncios"). Abrir feed/ranking para o Free também aumenta o engajamento.

## Impacto
- Servidor: migration `20261129120000_hybrid_ads.sql` (feed/ranking abertos a todo usuário logado,
  tabela `ad_rewards`, RPC `claim_ad_reward`, cota Free = 3 + vídeos).
- App: slice `features/ads` (AdMob, consentimento UMP, card nativo, banner, vídeo recompensado),
  tela `/pro` ("Remover anúncios").
- Play: "Contém anúncios", Data safety (ID de publicidade compartilhado com o Google), política de
  privacidade e termos atualizados. Guia: `docs/release/admob-setup.md`.

## Aprovação
- Decidido por: Ederson (fundador) — 2026-11-29
