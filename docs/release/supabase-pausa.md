# Supabase pausado — como reconhecer, reativar e evitar

O projeto `fishingdex` (ref `mfikwhzvkwdthfraghad`, sa-east-1) está no **plano Free** do Supabase.
No Free, o Supabase **pausa o projeto depois de ~7 dias sem atividade**. Pausado, ele some do ar
por inteiro, e o app e o site param juntos. Aconteceu entre 09/12 e 18/12/2026 (BUG-003).

## Sintomas
- App e site: login não entra, feed/ranking/coleção não carregam, foto não sobe.
- O endereço `mfikwhzvkwdthfraghad.supabase.co` **deixa de existir no DNS** (`Could not resolve
  host` / `NXDOMAIN`). Não é problema de internet: o Supabase tira o nome do ar.
- O workflow `keepalive` (GitHub Actions) fica vermelho e o GitHub manda e-mail.

## Como confirmar
```bash
npx supabase projects list   # o fishingdex aparece com status INACTIVE
```

## Como reativar (≈ 4 minutos, nada se perde)
Pelo painel: https://supabase.com/dashboard/project/mfikwhzvkwdthfraghad → **Restore project**.

Pela Management API (o mesmo que o painel faz), com um token de acesso pessoal (`sbp_...`):
```bash
curl -X POST https://api.supabase.com/v1/projects/mfikwhzvkwdthfraghad/restore \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN"
```
O status passa por `COMING_UP` → `RESTORING` → `ACTIVE_HEALTHY`. Banco, Storage (fotos), Auth
(contas e SMTP), Edge Functions e segredos do Vault voltam como estavam.

## Como conferir depois
```bash
curl https://mfikwhzvkwdthfraghad.supabase.co/auth/v1/health -H "apikey: <chave publicável>"   # 200
curl "https://mfikwhzvkwdthfraghad.supabase.co/rest/v1/fish_species?select=id&limit=1" -H "apikey: <chave publicável>"   # 200
```
A chave publicável está no `eas.json` (é pública: vai no app e no site). Para uma conferência
completa sem gravar nada, entre com a conta interna de revisão da Play e abra feed, ranking e
coleção. **Não** rode `scripts/e2e/supabase-smoke.mjs` em produção sem combinar antes: ele cria
contas e capturas de teste, e o cadastro dispara e-mail pelo SMTP próprio.

## Como evitar
1. **Keep-alive diário (em vigor):** `.github/workflows/keepalive.yml` lê o catálogo de espécies
   todo dia às 08:17 (Brasília). Isso conta como atividade, e o mesmo job confere se
   `fishingdex.app` está no ar. Para rodar na hora: GitHub → Actions → keepalive → *Run workflow*.
   - O GitHub **desliga workflows agendados de repositório público depois de 60 dias sem
     commits**. Se o repositório ficar parado, reative em Actions → keepalive → *Enable workflow*.
2. **Definitivo:** plano **Pro** do Supabase (US$ 25/mês por organização), que não pausa e traz
   backup diário. Faz sentido assim que houver usuários pagando (o webhook da RevenueCat depende
   do projeto no ar).
