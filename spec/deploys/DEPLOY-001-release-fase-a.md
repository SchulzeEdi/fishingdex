# DEPLOY-001 — release-fase-a

- **Data:** 2026-12-09
- **Ambiente:** producao (não há staging: Supabase `fishingdex` único, `mfikwhzvkwdthfraghad`,
  sa-east-1; site na Vercel publicado a partir da `main`)
- **Commit/sha:** `507b566` (main, merge do PR #62)
- **Origem:** SPRINT-008 / PRD-V1-02 (CHG-017) — task **T-16** (release da Fase A) + BUG-002
  (ADR-0011)
- **IaC:** — (`profile.cloud = none`; Supabase CLI + painel e deploy da Vercel pela integração com
  o GitHub)

## O que subiu
- **Tasks com efeito em produção (Fase A, vale para os apps 1.0/1.1 já publicados):** T-12 (Free
  visível — PR #51 + índices do PR #57), T-13 (captura sem cota + anti-spam, PR #54), T-14 (painel de
  tração no servidor, PR #52), T-15 (Termos/Privacidade, PR #50). RPCs que o app 1.2.0 vai usar,
  já no ar: T-18 (PR #58), T-20 (PR #56), T-21 (PR #55).
- **BUG-002 (limpeza do EXIF no servidor):** PR #61 (gatilho + Edge Function + script, ADR-0011) e
  PR #64 (mitigação da janela da CDN — ver Resultado).
- **Migrations aplicadas:** sim — `supabase db push --remote` depois de `--dry-run` revisado; 9:
  1. `20261212120000_free_visivel`
  2. `20261212120100_captura_sem_cota`
  3. `20261212120200_tracao`
  4. `20261212120300_estatisticas`
  5. `20261212120400_meus_pontos`
  6. `20261212120500_indices_feed`
  7. `20261212120600_exif_limpeza`
  8. `20261212120700_ranking_pesqueiro_periodo`
  9. `20261212120900_foto_privada_primeira_hora`

## Passos executados (Supabase `mfikwhzvkwdthfraghad`)
1. Segredo `EXIF_STRIP_SECRET` criado (guardado fora do repositório).
2. Edge Function `strip-exif` publicada com `--no-verify-jwt`. Teste: com o segredo → `not_found`
   (objeto inexistente, autenticação aceita); sem o segredo → 401.
3. Vault: `exif_strip_url` e `exif_strip_secret`.
4. Fotos existentes — `scripts/storage/strip-exif-existing.mjs`: 1 foto; simulação → `--apply` →
   limpa (EXIF removido, sem GPS).
5. `db push --remote` (após `--dry-run` revisado): as 9 migrations acima. Conferido: gatilho
   `objects_strip_exif` ativo em `storage.objects`; as 5 RPCs novas presentes.
6. Contas internas: 4 marcadas `is_internal` com `admin_set_user_internal` (fundador, Revisão Play,
   Angler, Fisher — todas as contas existentes). Sem e-mail no repositório.
7. Site: Termos e Privacidade novos no ar ("a partir da versão 1.2.0", data 11/12/2026).

Também nesta janela, fora do repositório: **Google Auth Platform — marca verificada e publicada**.
O login com Google passa a mostrar "fishingdex" em vez de `mfikwhzvkwdthfraghad.supabase.co`
(CHG-012, DT-11).

## Gates antes da promocao
- [x] Código de cada item mergeado na `main` via PR antes do push (PRs #48–#64).
- [x] `supabase db push --remote --dry-run` revisado antes de aplicar (CA-1 do T-16).
- [x] Edge Function testada em produção (com/sem segredo) antes de ligar o Vault.
- [x] Script de limpeza rodado em simulação antes do `--apply`.
- [ ] Staging com e2e dos fluxos de receita — não se aplica: não há staging (produção única); a
  cobertura das regras é a dos testes SQL `supabase/tests/09`–`16` nos PRs.

## Resultado
- **Status:** ok
- **Smoke em produção:**
  - Feed visto por uma conta interna Free: 4 capturas, 3 delas de outras contas Free (antes
    invisíveis) → T-12 no ar.
  - Ranking: 1 captura (só 1 captura com foto em produção).
  - Site com Termos/Privacidade novos.
  - Não registrado no smoke: a 4ª captura do mês de uma conta Free (coberta pelo
    `supabase/tests/10_captura_sem_cota.sql`).
- **Janela da CDN medida (BUG-002):** depois da limpeza, a CDN do Storage continuou servindo a cópia
  antiga (com EXIF) — inclusive no download autenticado sem parâmetro anti-cache — por até o
  `max-age` (3600 s nos envios do app). Isso motivou o **PR #64**, que entrou neste mesmo push:
  - `get_feed` esconde dos outros usuários a foto de captura com "Local privado" enquanto o objeto
    no Storage tiver menos de 65 min (conta pela criação do objeto; o dono sempre vê) — **D-27**;
    migration `20261212120900_foto_privada_primeira_hora`, teste `supabase/tests/16_*`;
  - o script de limpeza baixa com parâmetro anti-cache (a cópia da CDN dava falso "a limpar");
  - limite de 1 s nos testes de tempo do HEIC hostil (206 ms no CI com cobertura dava falso alarme).
- **Fica para depois:** retentativa da limpeza (DT-19) e limpeza no aparelho no app 1.2.0 (DT-20),
  que fecha a janela da CDN de vez.

## Plano de rollback
- **Banco:** as migrations são aditivas (`create or replace`, colunas com default); reverter =
  migration nova recriando as versões anteriores das funções (nunca `drop` que quebre os apps
  1.0/1.1).
- **Limpeza do EXIF:** na hora, `delete from vault.secrets where name = 'exif_strip_url';` (o
  gatilho para de chamar); de vez, migration com `drop trigger objects_strip_exif on storage.objects;`
  (`docs/release/exif-limpeza.md`).
- **Contas internas:** `admin_set_user_internal(<id>, false)`.
- **Site:** promover o deploy anterior na Vercel.
