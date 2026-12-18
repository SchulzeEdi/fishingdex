# BUG-004: Preenchimento automático do Android põe o nome da conta na vara e no molinete

- **Estado:** corrigido no código (`fix/autofill-equipamento`); entra no próximo build do app.
- **Severidade:** baixa (só interface; o dado fica na captura, visível só para o dono)
- **Reportado em:** 2026-12-18, no teste do AAB 1.2.0 (versionCode 17) no emulador, antes do envio à Play
- **Origem (rastreavel):** SPRINT-008 / T-28 (campos de equipamento) + `shared/ui/TextField`

## Descricao
Nos campos "Vara" e "Molinete" do registro de captura, o serviço de preenchimento automático do
Google ofereceu e aplicou o nome da conta Google do aparelho ("Ederson Schulze"). O nome acabou
salvo como equipamento da captura.

## Causa raiz
O `TextField` do design system só define `autoComplete` para senha e e-mail. Nos outros campos a
propriedade não chega ao Android, que deixa `importantForAutofill` em AUTO e decide por heurística.
No React Native 0.88, `autoComplete="off"` é o que leva a `IMPORTANT_FOR_AUTOFILL_NO`
(`ReactTextInputManager.kt`).

## Correcao
- **Branch:** fix/autofill-equipamento
- `TextField` aceita `autoComplete` (o padrão continua: senha e e-mail).
- `GearFields` (vara, molinete/carretilha, linha) passa `autoComplete="off"`.
- **Teste que garante:** não há teste de UI das telas RN (DT-01). Conferência manual no próximo
  build: focar a vara e confirmar que o Android não sugere nem aplica o nome.
