# BUG-001: No site, salvar captura com foto real não envia (fica carregando)

- **Estado:** resolvido (PR #48 mergeado na main em 2026-12-09, merge `346ab90`; o site publica a
  main pela Vercel)
- **Resolvido em:** 2026-12-09 · SPRINT-007 (corrigido em paralelo à SPRINT-008)
- **Severidade:** alta
- **Reportado em:** 2026-12-08 (pelo dono, testando no navegador)
- **Origem (rastreavel):** SPRINT-007 / CHG-004 — upload da foto direto no Supabase Storage
  (`src/shared/storage/storage.ts`), pensado para o app nativo; o site herdou o mesmo fluxo.

## Descricao
No site (fishingdex.app), registrar uma captura com uma foto real tirada no celular (uma traíra)
não conclui: o botão "Salvar captura" fica carregando e a captura não aparece. Nenhuma mensagem
de erro é mostrada.

## Passos para reproduzir
1. Entrar no site fishingdex.app logado.
2. Registrar captura → escolher uma foto real de câmera de celular (JPEG de vários MB ou HEIC).
3. Preencher espécie e tamanho → "Salvar captura".

## Esperado x Atual
- Esperado: a foto sobe (comprimida), a captura é salva e aparece a confirmação; se algo falhar,
  aparece uma mensagem clara e o botão volta ao normal.
- Atual: fica carregando / não envia, sem mensagem.

## Causa provável (análise inicial)
1. No web, o `expo-image-picker` **ignora `quality` e `allowsEditing`** (ver
   `ExponentImagePicker.web.js`): a foto original sobe sem compressão. Foto de câmera moderna
   passa fácil do limite de **5 MB** do bucket `catch-photos`.
2. No web, `Alert.alert` do react-native-web **não faz nada**: o erro do upload é engolido e o
   usuário não vê mensagem nenhuma.
3. O tipo do arquivo é adivinhado pela extensão da URI, mas no web a URI é `blob:` (sem
   extensão) — sempre vira `image/jpeg`, mesmo se a foto for PNG/HEIC.
4. Não há tempo limite no envio: em rede lenta (ou com a trava de sessão do auth-js presa) o
   botão pode girar indefinidamente.

## Causa confirmada (fix/foto-site-nao-envia)
Conferido no código das dependências instaladas (não reproduzido num navegador real com a foto do
dono — a reprodução é pelos testes abaixo, que simulam o fluxo do site com URI `blob:`).

- **Confirmado — sem compressão no site:** `expo-image-picker` 58.0.10 (`ExponentImagePicker.web.js`)
  só lê `mediaTypes`, `allowsMultipleSelection`, `base64` e `cameraType`; devolve
  `URL.createObjectURL(arquivo original)`. Foto de câmera de 12 MP+ passa dos 5 MB do bucket
  (`file_size_limit 5242880`) → o Storage recusa (413) e, antes disso, o envio de vários MB no 4G
  demora — é o "fica carregando".
- **Confirmado — erro engolido:** `react-native-web` 0.21.4 implementa `Alert.alert() {}` (vazio).
  O 413 virava `unknown` e o aviso não abria. O mesmo deixava mudos, no site, "Denunciar" no feed e
  "Excluir conta" no perfil (Alert com botões).
- **Corrigido na análise — tipo do arquivo:** no site o corpo é `Blob` e o storage-js monta
  `FormData`, **ignorando** a opção `contentType`; o tipo enviado já era o real do blob. O palpite
  pela URI `blob:` só errava a **extensão** do caminho (`.jpg` para PNG/HEIC).
- **Confirmado — sem tempo limite:** nem no upload nem no insert.
- **Descartado — trava `navigator.locks` do auth-js:** na 2.119.2 o auth-js é *lockless* por padrão
  (só usa trava se a opção `lock` for passada, e o projeto não passa); o `onAuthStateChange` do
  projeto é síncrono e não chama o Supabase. O refresh de token dentro do `getSession()` não tem
  tempo limite próprio, mas agora fica dentro do prazo do upload/insert.
- **Achado extra (privacidade):** a foto original do site levava o EXIF (inclusive GPS) para um
  bucket público. A recodificação no canvas remove o EXIF dos novos envios pelo site. Fotos antigas
  do site e as do app Android (o seletor copia o EXIF) seguem no **BUG-002**.
- **Fica para depois:** DT-14 (timeout não cancela; idempotência da captura), DT-15 (`editCatch`
  sem timeout) e DT-17 (erros de salvar fora do Sentry).

## Correcao
- **Branch:** fix/foto-site-nao-envia
- **O que mudou:**
  - Site: a foto é reduzida (lado maior 1600 px) e recodificada em JPEG 0.7 no canvas antes de subir
    (`src/shared/storage/read-image.web.ts`); no app segue lendo o arquivo já comprimido pelo seletor
    (`read-image.ts`). Foto que o navegador não abre (ex.: HEIC no Chrome) dá erro claro — já no
    seletor (0 x 0) e, por garantia, no envio.
  - Tipo e extensão saem da imagem preparada, não da URI (`uploadPublicImage` recebe o caminho sem
    extensão).
  - Tempo limite: 20 s para decodificar a foto no site; preparar+enviar a foto em 90 s no site e
    300 s no app (`upload-timeout.ts` / `.web.ts` — no app a foto tem 1,5–3,5 MB e o sinal na beira
    do rio é fraco); 30 s para gravar a captura. Estourou → aviso e o botão volta.
  - Gravação que estoura o prazo (`save_timeout`): o aviso diz que não deu para confirmar e pede para
    conferir o diário antes de tentar de novo, e as capturas são recarregadas (paliativo da captura
    duplicada; a idempotência de verdade é o DT-14).
  - Erros do Storage traduzidos: 413 → `photo_too_large`, 415 → `photo_unsupported` (pt/es/en).
  - `showAlert` em `@/shared/device` (alert() no site, Alert no app) na tela de registro e nos demais
    avisos; "Denunciar" e "Excluir conta" passam a usar `confirmAction` (no site, sem `confirm()`
    disponível, ação destrutiva não segue sozinha). ESLint passa a barrar
    `import { Alert } from 'react-native'` fora de `shared/device`.
- **Teste que cobre o bug:** `src/shared/storage/storage.test.ts` (prepara antes de enviar, tipo e
  extensão para URI `blob:`, tempo limite, 413), `src/shared/storage/read-image.web.test.ts`
  (redução 4032x3024 → 1600x1200 em JPEG, HEIC/0x0, decodificação presa, limite de 5 MB),
  `src/shared/lib/timeout.test.ts`, `src/shared/device/alert.test.ts` (alert() no site, Alert no app)
  e `src/shared/api/errors.test.ts` (413/415). Antes do fix falhavam (módulos inexistentes / `unknown`).
  Ajustes da revisão: prazo por plataforma em `storage.test.ts` (90 s não derruba o envio no app),
  `src/shared/device/confirm.test.ts`, `src/features/register-catch/api/register.api.test.ts`
  (30 s → `save_timeout`) e `src/features/register-catch/model/save-error.test.ts`.
- **PR / commit:** [PR #48](https://github.com/SchulzeEdi/fishingdex/pull/48) · commit `08174f3` ·
  merge na main `346ab90` (2026-12-09)
- **Corrigido em:** SPRINT-007
- **Ainda aberto (débitos, não reabrem o bug):** DT-14, DT-15 e DT-17 (ver STATUS). O achado de
  privacidade virou o BUG-002, resolvido no servidor no DEPLOY-001.

---
**Gate para fechar:** teste que reproduzia o bug passa; origem registrada; STATUS atualizado.
