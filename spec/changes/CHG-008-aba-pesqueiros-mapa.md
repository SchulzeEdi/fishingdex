# CHG-008 — Aba Pesqueiros com mapa

- **Data:** 2026-12-02
- **Artefato afetado:** design system (navegação) + CHG-006 (pesqueiros) + ADR-0009 (novo)
- **Tipo:** emenda in-place
- **Origem da mudança:** pedido do fundador — "precisa de uma aba embaixo do app junto com o feed,
  ranking, dex, perfil... adicionando pesqueiros, mostrando onde fica cada um no maps".

## O que muda
- **Navegação:** a barra inferior passa a ter 5 abas + o botão Registrar no centro — Feed, Ranking,
  Coleção | Registrar | Pesqueiros, Perfil. As abas se dividem em duas metades iguais para o botão
  ficar sempre no centro (a navegação original do design system já previa "Mapa/Pesqueiros").
- **Aba Pesqueiros** (`/fisheries`, antes uma tela empilhada): alterna **Lista | Mapa**. No mapa,
  um pino por pesqueiro (Parceiro maior e em destaque), a posição do pescador e, ao tocar num pino,
  o card do pesqueiro (toque abre a ficha). Filtros valem nas duas visões; o mapa mostra até 100.
- **Ficha do pesqueiro:** prévia do mapa com o pino; tocar abre "Como chegar".
- Saem os atalhos de pesqueiros do Feed, da Coleção e do Perfil (a aba substitui). Em Perfil fica
  "Meu pesqueiro" (dono) e "Moderar pesqueiros" (admin).
- A lista de pesqueiros passa a exigir login (está dentro das abas); a **ficha** continua pública
  (`/fisheries/<id>`), para o dono divulgar.

## Por que
Pesqueiro é procurado por lugar: o mapa responde "o que tem perto de mim" de relance, e a aba dá ao
marketplace o mesmo peso de Feed e Ranking — mais visitas, mais valor para o Parceiro.

## Impacto
- App: `shared/map` (ADR-0009, MapLibre GL + OpenFreeMap; `react-native-webview`), tab bar com
  metades iguais, rota `app/(tabs)/fisheries.tsx`, ficha com prévia do mapa; pt/es/en.
- Build novo do app (dependência nativa). Política de Privacidade: mapa carregado de serviços de
  terceiros (jsDelivr, OpenFreeMap), que recebem o IP.

## Aprovação
- Decidido por: Ederson (fundador) — 2026-12-02
