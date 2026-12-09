# ADR-0011: Limpeza do EXIF/GPS das fotos públicas no servidor (gatilho → pg_net → Edge Function)

- **Status:** aceito
- **Data:** 2026-12-09
- **Origem:** BUG-002 (foto pública pode levar o GPS do EXIF); pré-requisito da release da Fase A
  (T-16), porque o T-12 (PRD-V1-02) abre as fotos de todos no feed/rankings/perfil.

## Contexto
As fotos de captura e de pesqueiro ficam nos buckets públicos `catch-photos` e `fishery-photos`
(ADR-0008: o app grava direto no Storage). O app Android publicado (versões 11/16) envia a foto
recomprimida pelo `expo-image-picker`, que copia o EXIF do original (com `GPS*`) para ela, e o
site antigo enviava o arquivo original da câmera. Com o GPS no arquivo, o "Local privado" vaza
pela foto (RNF-4, constitution: lagoa privada não expõe a localização exata). Os apps publicados
só deixam de mandar EXIF quando a 1.2.0 estiver instalada, então a correção tem de valer para
qualquer cliente, já.

## Opções consideradas
1. **Limpar só no app** (antes do envio). Não cobre os apps já instalados nem as fotos antigas.
   Fica como complemento (1.2.0).
2. **Limpar num serviço na Vercel** (rota chamada pelo app depois do upload). Exige app novo para
   chamar a rota e não pega quem não chama; mesmo problema da opção 1.
3. **Gatilho no banco em `storage.objects` → `pg_net` → Edge Function** que baixa, limpa e regrava
   no mesmo caminho. Vale para qualquer cliente, sem mudar o app, e reaproveita peças que o projeto
   já usa (`pg_net` nas notificações push, CHG-014; Edge Functions nos webhooks, CHG-015).
4. **Bucket privado + URL assinada / transformação de imagem** do Supabase. Muda o contrato com os
   apps publicados (eles guardam e leem a URL pública) e a transformação depende do plano Pro.
5. **Database Webhook do painel** em vez da migration. Mesmo mecanismo da opção 3, mas fora do
   versionamento; fica como plano B se a migration não puder criar o gatilho.

## Decisão
Opção 3:
- **Gatilho** `objects_strip_exif` AFTER INSERT em `storage.objects`, só nos dois buckets
  (migration `20261212120600_exif_limpeza.sql`). A função do gatilho é `security definer` com
  `search_path` vazio e fica fora do alcance do app (sem `execute` para `anon`/`authenticated`).
  Um erro vira aviso no log e nunca barra o envio da foto.
- **Configuração no Vault**: URL da função (`exif_strip_url`) e segredo compartilhado
  (`exif_strip_secret`). Nada no repositório; sem `pg_net`, Vault ou segredos (CI, local, ou para
  desligar), o gatilho não faz nada.
- **Edge Function `strip-exif`** publicada com `--no-verify-jwt`: quem chama é o banco, sem
  usuário; a autenticação é o segredo no `Authorization` (`EXIF_STRIP_SECRET`, com
  `EXIF_STRIP_SECRET_PREVIOUS` opcional para trocar sem janela). Baixa e regrava com a service role.
- **Limpeza pura e sem recodificar** (`supabase/functions/_shared/exif.ts`, testada no vitest):
  remove segmentos/chunks de metadados de JPEG, PNG e WebP; no HEIC zera no lugar os itens
  Exif/XMP. Mantém a orientação num EXIF mínimo. Custo linear e limitado (arquivo hostil é
  recusado); arquivo que não dá para entender com segurança fica como está e é listado.
- **Sem loop**: só INSERT dispara; a regravação é um upsert (`INSERT ... ON CONFLICT DO UPDATE` no
  Storage), que não dispara AFTER INSERT; e a segunda passada não acha nada e não regrava.
- **Fotos antigas**: script `scripts/storage/strip-exif-existing.mjs` com a mesma limpeza
  (idempotente; simulação por padrão, `--apply` para gravar).

## Consequências
- Positivas: corrige para todos os clientes sem release do app; sem servidor novo; a limpeza é
  uma função pura, testada, usada igual pela Edge Function e pelo script.
- Negativas / riscos aceitos:
  - Janela curta entre o envio e a limpeza, e a CDN pode guardar a versão anterior até o `max-age`
    se a foto for aberta nesse intervalo. Medida no teste de produção; mitigação de reserva
    documentada (esconder a foto de captura com "Local privado" na primeira hora) e fecha de vez
    com a limpeza no aparelho (1.2.0).
  - O `pg_net` não tenta de novo: falha da função deixa a foto com EXIF até o repasse do script.
  - Depende de o papel da migration poder criar gatilho em `storage.objects`; se não puder, a
    migration avisa e o plano B é o Database Webhook do painel (a função aceita os dois corpos).
- Passo a passo de produção: `docs/release/exif-limpeza.md`.
- Reavaliar se: o Storage passar a oferecer gancho nativo de pós-upload, ou quando todos os apps
  ativos já limparem no aparelho (aí o gatilho vira só rede de segurança).
