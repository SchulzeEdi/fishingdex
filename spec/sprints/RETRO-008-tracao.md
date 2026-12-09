# RETRO-008: tracao

- **Sprint:** [SPRINT-008](SPRINT-008-tracao.md) · **Status da retro:** parcial (fechar depois da
  T-26 — app 1.2.0 enviado à Play e dia 0 da meta registrado)

## Entregue (até 2026-12-09)
- **Fase A em produção** ([DEPLOY-001](../deploys/DEPLOY-001-release-fase-a.md), main `507b566`):
  Free visível no feed/rankings/perfil (T-12), captura sem cota com anti-spam de 20 em 24 h (T-13,
  D-25), painel de tração no servidor e contas internas marcadas (T-14), Termos/Privacidade novos no
  site (T-15). 9 migrations aplicadas.
- **Fase B mergeada na main** (chega às lojas no app 1.2.0): T-17 (fim da cota/vídeo), T-18 (ranking
  do mês no pesqueiro), T-19 (compartilhar captura), T-20 (estatísticas Pro), T-21 (mapa dos meus
  pontos), T-22 (selo Pro), T-23 (`/pro` novo), T-24 (painel de tração).
- **Bugs:** BUG-001 resolvido (PR #48); BUG-002 resolvido no servidor (PR #61 + #64, ADR-0011) —
  falta a limpeza no aparelho na 1.2.0 (DT-20).
- **Fora do repositório:** marca "fishingdex" verificada e publicada no Google Auth Platform.
- **Em andamento:** T-25 (landing/ficha/notas), T-28 (local opcional + equipamento, D-28); depois
  T-26 (build 1.2.0).

## O que correu bem
- Ondas paralelas com um timestamp de migration por task: 9 migrations de PRs diferentes entraram
  num único `db push --remote` sem colisão.
- Revisão antes do merge pegou problemas reais: no PR #54, o vídeo dos apps 11/16 prometeria +1
  captura sem entregar (virou D-26); no PR #61, HEIC hostil prendia a CPU por minutos (agora termina
  em milissegundos).
- O guia de produção do EXIF (`docs/release/exif-limpeza.md`) já previa medir a janela da CDN e
  trazia a mitigação de reserva pronta para virar código.

## O que melhorar
- **A janela da CDN era real** e só apareceu no teste em produção: depois da limpeza, a CDN serviu a
  cópia com EXIF até em download autenticado. Mitigado no mesmo dia (PR #64, D-27); fecha de vez com
  a limpeza no aparelho na 1.2.0 (DT-20).
- **Teste de tempo com limite apertado** (HEIC hostil < 200 ms) deu falso alarme no CI com cobertura
  (206 ms); limite subiu para 1 s (o caso hostil levava > 20 s).
- **Hook de pre-push do harness não serve para worktrees:** roda os gates no repositório principal,
  e com worktrees paralelos dá EPERM/EEXIST em `dist/` (DT-21).
- **Docs que descrevem o Free ficaram para trás** do CHG-017: `spec/monetization.md` e
  `docs/release/admob-setup.md` (DT-22). Emenda que muda regra de produto precisa varrer os docs de
  operação no mesmo PR.

## Débitos técnicos gerados
| ID | Descrição | Onde | Prioridade |
|----|-----------|------|-----------|
| DT-18 | Atualizar Zod para ^4.6.7 (alerta do npm audit; hoje só valida a resposta da própria RPC) | dependências | baixa |
| DT-19 | Retentativa da limpeza do EXIF (pg_cron horário ou `--since` após cada release) | Supabase | media |
| DT-20 | Limpar o EXIF no aparelho no app 1.2.0 | app (registro/edição) | alta |
| DT-21 | Hook de pre-push do harness roda os gates no repo principal, não no worktree | harness / git hooks | media |
| DT-22 | `spec/monetization.md` (linha do Free) e `docs/release/admob-setup.md` desatualizados | docs | media |
| DT-23 | `npx expo install --fix` antes do build 1.2.0 (react-native 0.88.1 vs 0.88.2 e outros) | app | alta |
| DT-24 | `log_catch_share` recusa captura privada alheia que o feed mostra | Supabase / T-19 | baixa |

## Bugs abertos nesta sprint
- BUG-002: fotos públicas com GPS do EXIF — aberto e resolvido no servidor nesta sprint (DEPLOY-001).

## Deploy
- DEPLOY-001 (produção, 2026-12-09) · commit `507b566` · Resultado: ok

---
Após fechar: mover a SPRINT-008 para "fechada" no `state.json`, atualizar o histórico do
`spec/STATUS.md` e registrar o deploy da 1.2.0.
