// T-25 (PRD-V1-02 / CHG-017, RF-10): landing, ficha da Play e notas da versão 1.2.0 (pt/es/en).
// Teste de conteúdo — lê public/landing.html (pt no HTML, es/en no dicionário do <script>),
// public/parceiros.html e os textos de docs/release/, e confere: fim da cota de "3 capturas por
// mês" e do vídeo recompensado; Free sem limite e visível; ranking do mês em todo pesqueiro;
// compartilhar a captura; o Pro novo (os 4 benefícios da tela /pro) com os mesmos preços; nada de
// recurso que não existe; e os limites de caracteres da Play.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

// Os textos da vitrine do Pro e os preços vêm do próprio app (fonte única). O index.ts da slice
// subscribe-pro puxa o billing e a UI nativa, por isso o teste lê direto os dois módulos de model/.
import { proPriceLabels } from '@/features/subscribe-pro/model/prices';
import { PRO_BENEFITS } from '@/features/subscribe-pro/model/pro-benefits';
import { MESSAGES } from '@/shared/i18n';

type Lang = 'pt' | 'es' | 'en';
const LANGS: Lang[] = ['pt', 'es', 'en'];

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (rel: string) => readFileSync(`${ROOT}${rel}`, 'utf8').replace(/\r\n/g, '\n');

/** Texto corrido, sem tags/entidades HTML, com espaços normalizados. */
function plain(source: string): string {
  return source
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Tamanho como a Play conta (caractere a caractere, "•" e acentos valem 1). */
const chars = (text: string) => [...text].length;

// ---------------------------------------------------------------------------------------------
// Landing: pt = elementos com data-i18n no HTML; es/en = dicionário T do <script>.
// ---------------------------------------------------------------------------------------------
const LANDING = read('public/landing.html');
const MARKUP = LANDING.slice(0, LANDING.indexOf('<script>'));
const SCRIPT = LANDING.slice(LANDING.indexOf('<script>'));

function landingTexts(): Record<Lang, Record<string, string>> {
  const pt: Record<string, string> = {};
  const element = /<(\w+)\b[^>]*\bdata-i18n(?:-html)?="([^"]+)"[^>]*>([\s\S]*?)<\/\1\s*>/g;
  for (const m of MARKUP.matchAll(element)) pt[m[2] ?? ''] = plain(m[3] ?? '');
  const start = SCRIPT.indexOf('var T = ') + 'var T = '.length;
  const source = SCRIPT.slice(start, SCRIPT.indexOf('var BADGE')).trim().replace(/;$/, '');
  const dict = runInNewContext(`(${source})`) as Record<'es' | 'en', Record<string, string>>;
  const clean = (d: Record<string, string>) =>
    Object.fromEntries(Object.entries(d).map(([k, v]) => [k, plain(v)]));
  return { pt, es: clean(dict.es), en: clean(dict.en) };
}

const TEXTS = landingTexts();
const allText = (lang: Lang) => Object.values(TEXTS[lang]).join(' ');
/** Itens de uma lista numerada da landing (plans.free.N / plans.pro.N), na ordem. */
const listOf = (lang: Lang, prefix: string) =>
  Object.keys(TEXTS[lang])
    .filter((k) => new RegExp(`^${prefix.replace('.', '\\.')}\\.\\d+$`).test(k))
    .sort((a, b) => Number(a.split('.').pop()) - Number(b.split('.').pop()))
    .map((k) => TEXTS[lang][k] ?? '');

// O que saiu: a cota de "3 capturas por mês", as capturas extras por vídeo recompensado e o
// "ranking só no Pro" dos textos antigos.
const GONE = [
  /3 capturas/i,
  /3 catches/i,
  /capturas extra/i,
  /extra catches/i,
  /recompensad/i,
  /rewarded/i,
  /assist(a|indo) a (um )?v[ií]deo/i,
  /watch(ing)? (a )?videos?/i,
  /(mira|viendo) (un )?videos?/i,
  /No Pro, (a maior|você disputa)/i,
  /Con Pro, (la más grande|compites)/i,
  /With Pro, (the biggest|compete)/i,
];

// Recursos que NÃO existem na 1.2.0 e não podem ser prometidos (PRD-V1-02 §2, fora do escopo).
// A sigla (IA/AI) vai sem a flag "i" para não pegar "ia" (verbo) nem "ai" soltos.
const INVENTED: Record<Lang, RegExp[]> = {
  pt: [
    /\bIA\b/,
    /intelig[êe]ncia artificial|(identifica|reconhec)\S* (pela|por|a partir da) foto/i,
    /coment[áa]rio|notifica[çc]/i,
  ],
  es: [
    /\bIA\b/,
    /inteligencia artificial|(identifica|reconoc)\S* (por|con|a partir de) (la )?foto/i,
    /comentario|notificaci/i,
  ],
  en: [
    /\bAI\b/,
    /artificial intelligence|(identif|recogni)\S* .{0,20}photo/i,
    /comment|notification/i,
  ],
};

// Preços do Pro mantidos (D-23): R$ 19,90/mês ou R$ 149/ano; US$ 6,99/mês ou US$ 49,99/ano.
const PRICES: Record<Lang, { currency: 'BRL' | 'USD'; monthly: string; yearly: string }> = {
  pt: { currency: 'BRL', monthly: 'R$ 19,90', yearly: 'R$ 149' },
  es: { currency: 'USD', monthly: 'US$ 6,99', yearly: 'US$ 49,99' },
  en: { currency: 'USD', monthly: 'US$ 6.99', yearly: 'US$ 49.99' },
};

// Frases-chave da landing por texto (chave do data-i18n) e idioma.
const LANDING_RULES: Record<Lang, [key: string, rule: RegExp][]> = {
  pt: [
    ['hero.fine', /sem limite de capturas/i],
    ['plans.free.1', /capturas sem limite/i],
    ['plans.free.2', /aparecem no feed e disputam o ranking geral e o do pesqueiro/i],
    ['plans.free.3', /compartilhe a captura como imagem/i],
    ['plans.free.4', /anúncios/i],
    ['faq.1.a', /grátis, com anúncios e sem limite de capturas/i],
    ['faq.6.a', /no plano grátis suas capturas aparecem no feed/i],
    ['feat.fishery.t', /ranking do mês/i],
    ['feat.fishery.p', /todo pesqueiro aprovado tem o seu ranking/i],
    ['feat.share.t', /compartilhe a captura/i],
    ['feat.share.p', /imagem pronta para o WhatsApp e o Instagram/i],
    ['feat.share.p', /local privado nunca aparece/i],
  ],
  es: [
    ['hero.fine', /sin límite de capturas/i],
    ['plans.free.1', /capturas sin límite/i],
    ['plans.free.2', /aparecen en el feed y compiten en el ranking general y en el del pesquero/i],
    ['plans.free.3', /comparte tu captura como imagen/i],
    ['plans.free.4', /anuncios/i],
    ['faq.1.a', /gratis, con anuncios y sin límite de capturas/i],
    ['faq.6.a', /en el plan gratis tus capturas aparecen en el feed/i],
    ['feat.fishery.t', /ranking del mes/i],
    ['feat.fishery.p', /todo pesquero aprobado tiene su ranking/i],
    ['feat.share.t', /comparte tu captura/i],
    ['feat.share.p', /imagen lista para WhatsApp e Instagram/i],
    ['feat.share.p', /lugar privado nunca aparece/i],
  ],
  en: [
    ['hero.fine', /unlimited catches/i],
    ['plans.free.1', /unlimited catches/i],
    ['plans.free.2', /show in the feed and compete in the overall and fishing spot rankings/i],
    ['plans.free.3', /share your catch as an image/i],
    ['plans.free.4', /ads/i],
    ['faq.1.a', /free, with ads and unlimited catches/i],
    ['faq.6.a', /on the free plan your catches show in the feed/i],
    ['feat.fishery.t', /monthly ranking/i],
    ['feat.fishery.p', /every approved spot has its own ranking/i],
    ['feat.share.t', /share your catch/i],
    ['feat.share.p', /image ready for WhatsApp and Instagram/i],
    ['feat.share.p', /private spot never shows/i],
  ],
};

// ---------------------------------------------------------------------------------------------
// docs/release: ficha da Play (store-listing.md) e notas da versão (notas-da-versao.md).
// ---------------------------------------------------------------------------------------------
/** Trecho de um Markdown entre o título "## <heading>" e o próximo título de nível 2. */
function section(md: string, heading: string): string {
  const start = md.indexOf(`\n## ${heading}\n`);
  if (start < 0) return '';
  const next = md.indexOf('\n## ', start + 4);
  return md.slice(start, next < 0 ? undefined : next);
}
/** Conteúdo dos blocos ```text (o que se cola no Play Console), na ordem. */
const fences = (md: string) => [...md.matchAll(/```text\n([\s\S]*?)\n```/g)].map((m) => m[1] ?? '');

const LISTING = read('docs/release/store-listing.md');
const NOTES = read('docs/release/notas-da-versao.md');
const PLAY: Record<Lang, string> = { pt: 'pt-BR', es: 'es-419', en: 'en-US' };

const STORE = LANGS.map((lang) => {
  const [title = '', short = '', full = ''] = fences(section(LISTING, PLAY[lang]));
  return { lang, title, short, full };
});

const NOTES_BLOCK = fences(section(NOTES, '1.2.0'))[0] ?? '';
const noteOf = (lang: Lang) => {
  const tag = PLAY[lang];
  return new RegExp(`<${tag}>\\n?([\\s\\S]*?)\\n?</${tag}>`).exec(NOTES_BLOCK)?.[1]?.trim() ?? '';
};

const STORE_RULES: Record<Lang, { short: RegExp[]; full: RegExp[] }> = {
  pt: {
    short: [/sem limite/i, /ranking do mês/i],
    full: [
      /de graça e sem limite/i,
      /suas capturas aparecem no feed da comunidade e disputam o ranking, no plano grátis também/i,
      /ranking do mês em todo pesqueiro aprovado/i,
      /compartilh.{0,60}WhatsApp e o Instagram/i,
      /local e equipamento \(vara, molinete e linha\)/i,
      /Plano Free \(com anúncios\): capturas sem limite/i,
      /Plano Pro: sem anúncios, estatísticas do pescador.{0,120}mapa dos seus pontos de pesca.{0,40}selo Pro/i,
    ],
  },
  es: {
    short: [/sin límite/i, /ranking del mes/i],
    full: [
      /gratis y sin límite/i,
      /tus capturas aparecen en el feed de la comunidad y compiten en el ranking, también en el plan gratis/i,
      /ranking del mes en todo pesquero aprobado/i,
      /compart.{0,60}WhatsApp e Instagram/i,
      /lugar y equipo \(caña, reel y línea\)/i,
      /Plan Free \(con anuncios\): capturas sin límite/i,
      /Plan Pro: sin anuncios, estadísticas del pescador.{0,140}mapa de tus puntos de pesca.{0,40}insignia Pro/i,
    ],
  },
  en: {
    short: [/unlimited catches/i, /monthly ranking/i],
    full: [
      /free and with no limits/i,
      /your catches show in the community feed and compete in the ranking, on the free plan too/i,
      /monthly ranking at every approved fishing spot/i,
      /share.{0,60}WhatsApp and Instagram/i,
      /location and gear \(rod, reel and line\)/i,
      /Free plan \(with ads\): unlimited catches/i,
      /Pro plan: no ads, angler stats.{0,140}map of your catch spots.{0,40}Pro badge/i,
    ],
  },
};

const NOTE_RULES: Record<Lang, RegExp[]> = {
  pt: [
    /sem limite de capturas, e elas aparecem no feed e no ranking/i,
    /ranking do mês em todo pesqueiro/i,
    /compartilhe a captura como imagem/i,
    /localização e equipamento \(vara, molinete e linha\) opcionais no registro/i,
    /mesmo preço: sem anúncios, estatísticas, mapa dos seus pontos e selo Pro/i,
  ],
  es: [
    /sin límite de capturas, y aparecen en el feed y en el ranking/i,
    /ranking del mes en todo pesquero/i,
    /comparte tu captura como imagen/i,
    /ubicación y equipo \(caña, reel y línea\) opcionales al registrar/i,
    /mismo precio: sin anuncios, estadísticas, mapa de tus puntos e insignia Pro/i,
  ],
  en: [
    /unlimited catches, now shown in the feed and ranking/i,
    /monthly ranking at every fishing spot/i,
    /share your catch as an image/i,
    /optional location and gear \(rod, reel and line\) when logging a catch/i,
    /same price: no ads, stats, a map of your spots and the Pro badge/i,
  ],
};

describe('T-25 — landing, ficha da Play e notas da 1.2.0 (pt/es/en)', () => {
  it('CA-1: a landing inteira (meta, pt, es e en) não fala mais em "3 capturas por mês" nem em vídeo recompensado', () => {
    for (const re of [...GONE, /v[ií]deo/i]) expect(LANDING).not.toMatch(re);
  });

  it('CA-1: a landing tem es e en para cada texto marcado com data-i18n, sem chave sobrando', () => {
    const keys = [...MARKUP.matchAll(/data-i18n(?:-html|-alt|-aria)?="([^"]+)"/g)].map(
      (m) => m[1] ?? '',
    );
    const unique = [...new Set(keys)].sort();
    expect(unique.length).toBeGreaterThan(40);
    expect(Object.keys(TEXTS.es).sort()).toEqual(unique);
    expect(Object.keys(TEXTS.en).sort()).toEqual(unique);
  });

  it.each(LANGS)(
    'CA-1: landing (%s) mostra o Free sem limite e visível no feed e nos rankings, o ranking do mês em todo pesqueiro e compartilhar a captura como imagem',
    (lang) => {
      for (const [key, rule] of LANDING_RULES[lang]) {
        expect(TEXTS[lang][key], key).toBeDefined();
        expect(TEXTS[lang][key], key).toMatch(rule);
      }
      for (const re of GONE) expect(allText(lang)).not.toMatch(re);
    },
  );

  it.each(LANGS)(
    'CA-1: landing (%s) lista no Pro os 4 benefícios da tela /pro (sem anúncios, estatísticas, mapa dos meus pontos e selo), na ordem e com o mesmo texto do app',
    (lang) => {
      expect(listOf(lang, 'plans.pro')).toEqual(PRO_BENEFITS.map((k) => MESSAGES[lang][k]));
      expect(listOf(lang, 'plans.free')).toHaveLength(4);
    },
  );

  it.each(LANGS)('CA-1: landing (%s) mantém os preços do Pro (D-23)', (lang) => {
    const { currency, monthly, yearly } = PRICES[lang];
    expect(proPriceLabels(currency, lang)).toEqual({ monthly, yearly });
    const price = TEXTS[lang]['plans.pro.price'] ?? '';
    expect(price).toContain(monthly);
    expect(price).toContain(yearly);
  });

  it.each(LANGS)(
    'CA-1: landing (%s) não promete recurso que não existe (IA por foto, comentários, notificações)',
    (lang) => {
      for (const re of INVENTED[lang]) expect(allText(lang)).not.toMatch(re);
    },
  );

  it('CA-1: parceiros.html põe o ranking do mês no Básico grátis e não o vende como benefício do Parceiro (D-17)', () => {
    const page = read('public/parceiros.html');
    const basic = /<section class="plan">([\s\S]*?)<\/section>/.exec(page)?.[1] ?? '';
    const partner = /<section class="plan partner">([\s\S]*?)<\/section>/.exec(page)?.[1] ?? '';
    expect(plain(basic)).toMatch(/Grátis.*ranking do mês/i);
    expect(partner.length).toBeGreaterThan(0);
    expect(partner).not.toMatch(/ranking/i);
    expect(plain(page)).toMatch(/Todo pesqueiro aprovado tem o ranking/i);
  });

  it.each(STORE)(
    'CA-2: ficha da Play ($lang) respeita os limites (título ≤ 30, descrição curta ≤ 80, completa ≤ 4000)',
    ({ title, short, full }) => {
      expect(chars(title)).toBeGreaterThan(0);
      expect(chars(title)).toBeLessThanOrEqual(30);
      expect(chars(short)).toBeGreaterThan(0);
      expect(chars(short)).toBeLessThanOrEqual(80);
      expect(chars(full)).toBeGreaterThan(500);
      expect(chars(full)).toBeLessThanOrEqual(4000);
    },
  );

  it.each(STORE)(
    'CA-2: ficha da Play ($lang) mostra o Free sem limite e visível, o ranking do mês nos pesqueiros, compartilhar, local e equipamento opcionais e o Pro novo, sem "3 capturas" nem recurso inexistente',
    ({ lang, short, full }) => {
      for (const re of STORE_RULES[lang].short) expect(short).toMatch(re);
      for (const re of STORE_RULES[lang].full) expect(full).toMatch(re);
      for (const re of GONE) expect(`${short}\n${full}`).not.toMatch(re);
      for (const re of INVENTED[lang]) expect(`${short}\n${full}`).not.toMatch(re);
    },
  );

  it('CA-2: notas da 1.2.0 vêm no formato de idiomas da Play (pt-BR, es-419, en-US)', () => {
    expect(NOTES_BLOCK.match(/<[\w-]+>/g)).toEqual(['<pt-BR>', '<es-419>', '<en-US>']);
  });

  it.each(LANGS)(
    'CA-2: notas da 1.2.0 (%s) têm até 500 caracteres e cobrem Free sem limite, ranking do mês no pesqueiro, compartilhar, local e equipamento opcionais e o Pro novo',
    (lang) => {
      const note = noteOf(lang);
      expect(chars(note)).toBeGreaterThan(0);
      expect(chars(note)).toBeLessThanOrEqual(500);
      for (const re of NOTE_RULES[lang]) expect(note).toMatch(re);
      for (const re of GONE) expect(note).not.toMatch(re);
      for (const re of INVENTED[lang]) expect(note).not.toMatch(re);
    },
  );

  it.each(LANGS.flatMap((lang) => ['1.2.1', '1.2.2'].map((v) => [v, lang] as const)))(
    '%s: notas (%s) no formato da Play, até 500 caracteres, sem cota nem vídeo',
    (version, lang) => {
      const block = fences(section(NOTES, version))[0] ?? '';
      expect(block.match(/<[\w-]+>/g)).toEqual(['<pt-BR>', '<es-419>', '<en-US>']);
      const tag = PLAY[lang];
      const note =
        new RegExp(`<${tag}>\\n?([\\s\\S]*?)\\n?</${tag}>`).exec(block)?.[1]?.trim() ?? '';
      expect(chars(note)).toBeGreaterThan(0);
      expect(chars(note)).toBeLessThanOrEqual(500);
      for (const re of GONE) expect(note).not.toMatch(re);
    },
  );

  it('CA-2: os textos de release (ficha, notas e guia da landing) não falam mais na cota nem no vídeo recompensado', () => {
    const docs = [LISTING, NOTES, read('docs/release/landing.md')];
    const stale = [
      /3 capturas/i,
      /3 catches/i,
      /capturas extra/i,
      /extra catches/i,
      /por v[ií]deo/i,
    ];
    for (const doc of docs) for (const re of stale) expect(doc).not.toMatch(re);
  });
});
