# RETRO-007: online-supabase

- **Sprint:** SPRINT-007 · **Status da retro:** parcial (fechar depois do teste do APK online)

## Entregue
App online no Supabase com regras no banco, login, feed/ranking reais, exclusão de conta,
denúncia, termos e preferências de idioma/moeda.

## O que correu bem
- Escrever as regras como triggers/RPC e testá-las num Postgres com shim do Supabase pegou os
  problemas antes do servidor real; o smoke test contra o Supabase passou de primeira (21/21).
- Reaproveitar as regras de domínio em TS para a validação imediata na UI.

## O que melhorar
- `supabase db push` sem `--remote` mira a stack **local** — nesta máquina ela é de outro projeto.
  A migration falhou e foi revertida (transação), sem alterar nada, mas o comando certo é sempre
  `supabase db push --remote` com `--dry-run` antes.
- O modo de web "static" do Expo vazava memória com o cliente do Supabase no servidor de
  desenvolvimento; o web passou para SPA ("single").
- **Build de release que só compila não basta.** Os APK/AAB com AdMob (PR #20 em diante, AAB 6
  a 8) fechavam ao abrir: o SDK do AdMob traz o WorkManager, e o R8 (ligado por padrão no Expo
  58, `android.enableMinifyInReleaseBuilds=true`) apagou o construtor de `WorkDatabase_Impl`
  ("Failed to create an instance of androidx.work.impl.WorkDatabase"). Pego no emulador antes
  de qualquer envio à Play; corrigido com regras `-keep` via `expo-build-properties`
  (`app.config.js`). Regra nova: **todo APK de release roda no emulador antes de virar AAB para
  a loja** — dependência nativa nova só conta como pronta depois de abrir o app.

## Débitos técnicos gerados
| ID | Descrição | Onde | Prioridade |
|----|-----------|------|-----------|
| DT-09 | E-mail próprio (SMTP, ex.: Resend) para ligar a confirmação de cadastro e "esqueci a senha" | Supabase Auth | alta (antes da produção) |
| DT-10 | Seguir pescadores (o feed hoje é da comunidade Pro, não de quem você segue — D-7) | app + `follows` | média |
| DT-11 | Login com Google/Apple (D-5) | Supabase Auth + app | média |
