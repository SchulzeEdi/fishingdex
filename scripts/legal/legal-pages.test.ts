// T-15 (PRD-V1-02 / CHG-017): Termos e Privacidade com a captura do Free pública.
// Teste de conteúdo — lê as páginas publicadas (public/*.html) e a fonte em Markdown
// (docs/legal/*.md) e confere, nos 3 idiomas (pt/en/es), a regra nova de visibilidade,
// o "Local privado", o compartilhar no aparelho e a saída da cota/vídeo recompensado.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

type Lang = 'pt' | 'en' | 'es';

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
  { name: 'public/privacy.html', kind: 'html' as const },
  { name: 'public/terms.html', kind: 'html' as const },
  { name: 'docs/legal/privacy-policy.md', kind: 'md' as const },
  { name: 'docs/legal/terms.md', kind: 'md' as const },
].map((d) => ({ ...d, text: sections(read(d.name), d.kind) }));

const LANGS: Lang[] = ['pt', 'en', 'es'];

// Frases-chave de cada regra, por idioma (o texto pode variar em volta delas).
const RULES: Record<Lang, { visible: RegExp[]; privateSpot: RegExp; share: RegExp[] }> = {
  pt: {
    visible: [
      /toda captura com foto/i,
      /Free/,
      /Pro/,
      /feed/i,
      /ranking geral/i,
      /ranking do pesqueiro/i,
      /perfil público/i,
    ],
    privateSpot: /"Local privado".{0,80}(local e o pesqueiro|o local e o pesqueiro)/i,
    share: [
      /compartilhar/i,
      /gerada no seu (próprio )?aparelho/i,
      /servidores do fishingdex/i,
      /toque/i,
    ],
  },
  en: {
    visible: [
      /every catch with a photo/i,
      /Free/,
      /Pro/,
      /feed/i,
      /overall ranking/i,
      /fishing spot/i,
      /public profile/i,
    ],
    privateSpot: /"Private spot".{0,80}spot and fishing spot/i,
    share: [/shar(e|ing)/i, /created on your (own )?device/i, /fishingdex servers/i, /tap/i],
  },
  es: {
    visible: [
      /toda captura con foto/i,
      /Free/,
      /Pro/,
      /feed/i,
      /ranking general/i,
      /ranking del pesquero/i,
      /perfil público/i,
    ],
    privateSpot: /"Lugar privado".{0,80}(el lugar y el pesquero)/i,
    share: [
      /compartir/i,
      /se genera en tu (propio )?dispositivo/i,
      /servidores de fishingdex/i,
      /toque/i,
    ],
  },
};

// O que saiu com o CHG-017: cota de "3 capturas por mês" e o vídeo recompensado.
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
];

const DATES: Record<Lang, string> = {
  pt: '9 de dezembro de 2026',
  en: 'December 9, 2026',
  es: '9 de diciembre de 2026',
};

describe('T-15 — Termos e Privacidade: captura do Free pública (pt/es/en)', () => {
  const cases = DOCS.flatMap((d) =>
    LANGS.map((lang) => ({ doc: d.name, lang, text: d.text[lang] })),
  );

  it.each(cases)(
    'CA-1: $doc ($lang) diz que toda captura com foto (Free ou Pro) aparece no feed, nos rankings e no perfil público, que o local privado segue oculto e que compartilhar gera a imagem no aparelho e conta o toque',
    ({ lang, text }) => {
      expect(text.length).toBeGreaterThan(0);
      const rules = RULES[lang];
      for (const re of rules.visible) expect(text).toMatch(re);
      expect(text).toMatch(rules.privateSpot);
      for (const re of rules.share) expect(text).toMatch(re);
    },
  );

  it.each(cases)(
    'CA-2: $doc ($lang) não fala mais em "3 capturas por mês" nem em vídeo recompensado e tem a data de atualização nova',
    ({ lang, text }) => {
      expect(text.length).toBeGreaterThan(0);
      for (const re of GONE) expect(text).not.toMatch(re);
      expect(text).toContain(DATES[lang]);
      expect(text).not.toMatch(/11 de dezembro de 2026|December 11, 2026|11 de diciembre de 2026/);
    },
  );
});
