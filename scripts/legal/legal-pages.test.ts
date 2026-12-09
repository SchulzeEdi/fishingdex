// T-15 (PRD-V1-02 / CHG-017): Termos e Privacidade com a captura do Free pública.
// Teste de conteúdo — lê as páginas publicadas (public/*.html) e a fonte em Markdown
// (docs/legal/*.md) e confere, nos 3 idiomas (pt/en/es), a regra de visibilidade que o servidor
// aplica (feed/perfil para toda captura; rankings só com foto e nunca "Local privado"), o
// compartilhar no aparelho e a saída da cota/vídeo recompensado.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

type Lang = 'pt' | 'en' | 'es';
type DocType = 'privacy' | 'terms';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (rel: string) => readFileSync(`${ROOT}${rel}`, 'utf8');

/** Texto corrido, sem tags/entidades HTML nem marcação Markdown, com espaços normalizados. */
function plain(source: string): string {
  return source
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[*_|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Divide o documento nas 3 versões (cada idioma começa num título de nível 1). */
function sections(source: string, kind: 'html' | 'md'): Record<Lang, string> {
  const parts = kind === 'html' ? source.split(/<h1\b/) : source.split(/^# /m);
  const blocks = parts.slice(1).map(plain);
  const pick = (test: (b: string) => boolean) => blocks.find(test) ?? '';
  return {
    pt: blocks[0] ?? '',
    en: pick((b) => b.includes('(English)')),
    es: pick((b) => b.includes('(Español)')),
  };
}

const DOCS = [
  { name: 'public/privacy.html', kind: 'html' as const, type: 'privacy' as DocType },
  { name: 'public/terms.html', kind: 'html' as const, type: 'terms' as DocType },
  { name: 'docs/legal/privacy-policy.md', kind: 'md' as const, type: 'privacy' as DocType },
  { name: 'docs/legal/terms.md', kind: 'md' as const, type: 'terms' as DocType },
].map((d) => ({ ...d, raw: read(d.name), text: sections(read(d.name), d.kind) }));

const LANGS: Lang[] = ['pt', 'en', 'es'];

interface Rules {
  /** Toda captura (com ou sem foto) no feed e no perfil público, no Free ou no Pro. */
  visible: RegExp[];
  /** Só as com foto entram no ranking geral e no do pesqueiro. */
  rankings: RegExp;
  /** "Local privado": esconde local e pesqueiro e tira a captura dos rankings. */
  privateSpot: RegExp;
  /** Compartilhar: imagem gerada no aparelho, não vai ao servidor, o app conta o toque. */
  share: RegExp[];
  /** Privacidade: o que a imagem leva (inclui o nome do pescador e a posição no ranking do mês). */
  shareCard: RegExp;
  /** Termos: sem limite mensal só a partir da 1.2.0 + anti-spam de 20 em 24 h. */
  freeLimit: RegExp[];
}

// Frases-chave de cada regra, por idioma (o texto pode variar em volta delas).
const RULES: Record<Lang, Rules> = {
  pt: {
    visible: [
      /toda captura aparece para os outros usuários no feed e no seu perfil público/i,
      /no plano Free ou no Pro/i,
    ],
    rankings: /têm foto também entram no ranking geral e no ranking do pesqueiro/i,
    privateSpot:
      /"Local privado".{0,60}o local e o pesqueiro ficam ocultos.{0,80}fora dos rankings/i,
    share: [
      /compartilhar/i,
      /gerada no seu (próprio )?aparelho/i,
      /servidores do fishingdex/i,
      /toque/i,
    ],
    shareCard: /imagem para compartilhar \(.{0,80}seu nome.{0,120}posição no ranking do mês\)/i,
    freeLimit: [
      /A partir da versão 1\.2\.0 do app.{0,100}sem limite mensal/i,
      /atualize-o pela loja/i,
      /no máximo 20 capturas em 24 horas/i,
    ],
  },
  en: {
    visible: [
      /every catch appears to other users in the feed and on your public profile/i,
      /on the Free or the Pro plan/i,
    ],
    rankings:
      /with a photo also enter the overall ranking and the ranking of the tagged fishing spot/i,
    privateSpot:
      /"Private spot".{0,60}the spot and the fishing spot stay hidden.{0,80}out of the rankings/i,
    share: [/shar(e|ing)/i, /created on your (own )?device/i, /fishingdex servers/i, /tap/i],
    shareCard: /share image \(.{0,80}your name.{0,120}position in the month's ranking\)/i,
    freeLimit: [
      /From version 1\.2\.0 of the app.{0,100}no monthly limit/i,
      /update it from the store/i,
      /at most 20 catches in 24 hours/i,
    ],
  },
  es: {
    visible: [
      /toda captura aparece para los demás usuarios en el feed y en tu perfil público/i,
      /en el plan Free o en el Pro/i,
    ],
    rankings: /tienen foto también entran en el ranking general y en el ranking del pesquero/i,
    privateSpot:
      /"Lugar privado".{0,60}el lugar y el pesquero quedan ocultos.{0,80}fuera de los rankings/i,
    share: [
      /compartir/i,
      /se genera en tu (propio )?dispositivo/i,
      /servidores de fishingdex/i,
      /toque/i,
    ],
    shareCard: /imagen para compartir \(.{0,80}tu nombre.{0,120}posición en el ranking del mes\)/i,
    freeLimit: [
      /A partir de la versión 1\.2\.0 de la app.{0,100}sin límite mensual/i,
      /actualízala desde la tienda/i,
      /como máximo 20 capturas en 24 horas/i,
    ],
  },
};

// O que saiu: cota de "3 capturas por mês", vídeo recompensado, "Free invisível", a regra errada
// de "só captura com foto aparece" e o "sem limite" incondicional (os apps < 1.2.0 ainda limitam).
const GONE = [
  /3 capturas/i,
  /capturas extras/i,
  /3 catches/i,
  /extra catches/i,
  /v[ií]deo/i,
  /recompensad/i,
  /rewarded/i,
  /Free users are not shown/i,
  /não aparece para outros usuários/i,
  /para assinantes Pro/i,
  /toda captura com foto/i,
  /every catch with a photo/i,
  /toda captura con foto/i,
  /não tem limite mensal|has no monthly catch limit|no tiene límite mensal/i,
  /capturas por dia|catches per day|capturas por día/i,
];

// A data não pode andar para trás: o site publicado já dizia 11/12/2026 (a data final é revista
// na release da Fase A, T-16 — por isso o teste aceita essa data ou uma posterior).
const PUBLISHED = '2026-12-11';
const MONTHS: Record<Lang, string[]> = {
  pt: [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  es: [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ],
};

/** Data de atualização da versão em ISO (AAAA-MM-DD), ou null se não achar. */
function updatedAt(lang: Lang, text: string): string | null {
  const m =
    lang === 'en'
      ? /Last updated: (\p{L}+) (\d{1,2}), (\d{4})/u.exec(text)
      : /Última (?:atualização|actualización): (\d{1,2}) de (\p{L}+) de (\d{4})/u.exec(text);
  if (!m) return null;
  const [day, month, year] = lang === 'en' ? [m[2], m[1], m[3]] : [m[1], m[2], m[3]];
  const index = MONTHS[lang].indexOf(month ?? '');
  if (index < 0) return null;
  return `${year}-${String(index + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

describe('T-15 — Termos e Privacidade: captura do Free pública (pt/es/en)', () => {
  const cases = DOCS.flatMap((d) =>
    LANGS.map((lang) => ({ doc: d.name, type: d.type, lang, text: d.text[lang] })),
  );

  it.each(cases)(
    'CA-1: $doc ($lang) diz que toda captura (Free ou Pro) aparece no feed e no perfil público, que as com foto entram nos rankings, que o local privado esconde local e pesqueiro e fica fora dos rankings, e que compartilhar gera a imagem no aparelho e conta o toque',
    ({ type, lang, text }) => {
      expect(text.length).toBeGreaterThan(0);
      const rules = RULES[lang];
      for (const re of rules.visible) expect(text).toMatch(re);
      expect(text).toMatch(rules.rankings);
      expect(text).toMatch(rules.privateSpot);
      for (const re of rules.share) expect(text).toMatch(re);
      if (type === 'privacy') expect(text).toMatch(rules.shareCard);
    },
  );

  it.each(cases)(
    'CA-2: $doc ($lang) não fala mais em "3 capturas por mês" nem em vídeo recompensado e tem a data de atualização (≥ 11/12/2026)',
    ({ type, lang, text }) => {
      expect(text.length).toBeGreaterThan(0);
      for (const re of GONE) expect(text).not.toMatch(re);
      const date = updatedAt(lang, text);
      expect(date, 'data de atualização').not.toBeNull();
      expect(date! >= PUBLISHED, `${date} < ${PUBLISHED}`).toBe(true);
      if (type === 'terms') for (const re of RULES[lang].freeLimit) expect(text).toMatch(re);
    },
  );

  it.each(DOCS.map((d) => ({ doc: d.name, text: d.text })))(
    'CA-2: $doc tem a mesma data de atualização nos 3 idiomas',
    ({ text }) => {
      const dates = LANGS.map((lang) => updatedAt(lang, text[lang]));
      expect(new Set(dates).size).toBe(1);
    },
  );

  it.each(DOCS.filter((d) => d.kind === 'html').map((d) => ({ doc: d.name, raw: d.raw })))(
    'acessibilidade: $doc marca cada versão com o lang do idioma (pt-BR, en, es)',
    ({ raw }) => {
      expect(raw).toContain('<section lang="pt-BR">');
      expect(raw).toContain('<section lang="en">');
      expect(raw).toContain('<section lang="es">');
    },
  );
});

// T-28: ponto da captura no mapa e equipamento, opcionais e só do dono (Privacidade, 3 idiomas).
const CATCH_EXTRAS: Record<Lang, RegExp[]> = {
  pt: [
    /ponto da captura no mapa/i,
    /"Usar minha localização"/,
    /vara, molinete\/carretilha e linha/i,
    /só você vê/i,
    /nunca (saem|aparece) no feed, nos rankings, no perfil público nem na imagem de compartilhar/i,
    /com "Local privado", o local (e o pesqueiro )?continuam? ocultos? para os outros/i,
  ],
  en: [
    /catch spot on the map/i,
    /"Use my location"/,
    /rod, reel and line/i,
    /only visible to you/i,
    /never show in the feed, the rankings, your public profile or the share image/i,
    /with "Private spot" the spot stays hidden from others/i,
  ],
  es: [
    /punto de la captura en el mapa/i,
    /"Usar mi ubicación"/,
    /caña, reel y línea/i,
    /solo tú los ves/i,
    /nunca aparecen en el feed, los rankings, tu perfil público ni la imagen para compartir/i,
    /con "Lugar privado" el lugar sigue oculto para los demás/i,
  ],
};

describe('T-28 — Privacidade: ponto da captura e equipamento opcionais (pt/es/en)', () => {
  const cases = DOCS.filter((d) => d.type === 'privacy').flatMap((d) =>
    LANGS.map((lang) => ({ doc: d.name, lang, text: d.text[lang] })),
  );

  it.each(cases)(
    'CA-6: $doc ($lang) cita o ponto opcional da captura (só você vê, nunca no feed/rankings/perfil/card; "Local privado" segue ocultando o local) e o equipamento (vara, molinete/carretilha e linha)',
    ({ lang, text }) => {
      expect(text.length).toBeGreaterThan(0);
      for (const re of CATCH_EXTRAS[lang]) expect(text).toMatch(re);
    },
  );
});
