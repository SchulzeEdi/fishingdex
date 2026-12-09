# Notas da versão (Google Play)

Texto do campo **Notas da versão** ao criar a versão de produção no Play Console (Versões ›
Produção › Criar versão). O bloco já vem no formato de várias línguas da Play: cole tudo de uma
vez, com as tags `<pt-BR>`, `<es-419>` e `<en-US>`.

Limite da Play: **500 caracteres por idioma** (o que fica entre as tags). Fale do que mudou para o
pescador, sem pedir avaliação e sem prometer o que ainda não está no app. O teste
`scripts/release/release-texts.test.ts` confere o limite e o conteúdo.

## 1.2.0

PRD-V1-02 / CHG-017 (T-25), enviada na T-26. O que muda para o usuário:

- o plano grátis registra sem limite e as capturas aparecem no feed e no ranking (D-15, D-16); sai
  a cota mensal e o vídeo recompensado;
- o ranking do mês aparece em todo pesqueiro aprovado, com o maior do mês no topo (D-17);
- compartilhar a captura como imagem para WhatsApp e Instagram (D-20);
- local e equipamento (vara, molinete e linha) opcionais no registro (T-28);
- o Pro passa a ser sem anúncios + estatísticas + mapa dos meus pontos + selo, com o mesmo preço
  (D-19, D-23).

Se a T-28 não entrar nesta versão, tire a 4ª linha dos três idiomas.

```text
<pt-BR>
• Plano grátis sem limite de capturas, e elas aparecem no feed e no ranking
• Ranking do mês em todo pesqueiro, com o maior do mês em destaque
• Compartilhe a captura como imagem no WhatsApp e no Instagram
• Localização e equipamento (vara, molinete e linha) opcionais no registro
• Pro novo, mesmo preço: sem anúncios, estatísticas, mapa dos seus pontos e selo Pro
</pt-BR>
<es-419>
• Plan gratis sin límite de capturas, y aparecen en el feed y en el ranking
• Ranking del mes en todo pesquero, con el más grande del mes destacado
• Comparte tu captura como imagen en WhatsApp e Instagram
• Ubicación y equipo (caña, reel y línea) opcionales al registrar
• Nuevo Pro, mismo precio: sin anuncios, estadísticas, mapa de tus puntos e insignia Pro
</es-419>
<en-US>
• Free plan with unlimited catches, now shown in the feed and ranking
• Monthly ranking at every fishing spot, with the month's biggest fish on top
• Share your catch as an image on WhatsApp and Instagram
• Optional location and gear (rod, reel and line) when logging a catch
• New Pro, same price: no ads, stats, a map of your spots and the Pro badge
</en-US>
```

## Versões anteriores

As notas das versões até a 1.1.x ficaram no Play Console; a dos pesqueiros está em
[`pesqueiros.md`](./pesqueiros.md) (checklist, item 5).
