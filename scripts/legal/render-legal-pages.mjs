// Publica a Política de Privacidade e os Termos como páginas estáticas do site (fishingdex.app),
// a partir de docs/legal/*.md — a fonte da verdade continua sendo o Markdown.
// Uso (marked não fica nas deps do projeto):
//   npm i --no-save marked && node scripts/legal/render-legal-pages.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { marked } from 'marked';

const PAGES = [
  { md: 'docs/legal/privacy-policy.md', out: 'public/privacy.html', title: 'Política de Privacidade — fishingdex' },
  { md: 'docs/legal/terms.md', out: 'public/terms.html', title: 'Termos de Uso — fishingdex' },
];

// Âncoras estáveis nos títulos (a Play pede um link direto para a exclusão de conta).
const slug = (text) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

marked.use({
  gfm: true,
  renderer: {
    heading({ tokens, depth }) {
      const text = this.parser.parseInline(tokens);
      return `<h${depth} id="${slug(text.replace(/<[^>]+>/g, ''))}">${text}</h${depth}>\n`;
    },
  },
});

const page = (title, body) => `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  :root { --primary:#0e4d5c; --ink:#0b1f24; --muted:#5a564c; --sand:#f7f5f0; --line:#e3dfd5; --accent:#21c0a8; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--sand); color:var(--ink);
    font:16px/1.6 -apple-system, "Segoe UI", Roboto, Inter, Arial, sans-serif; }
  header { background:var(--primary); color:var(--sand); padding:20px 16px; }
  header a { color:var(--sand); text-decoration:none; font-weight:700; font-size:20px; }
  main { max-width:760px; margin:0 auto; padding:24px 16px 64px; }
  h1 { font-size:28px; line-height:1.2; } h2 { margin-top:32px; font-size:20px; }
  a { color:var(--primary); } hr { border:0; border-top:1px solid var(--line); margin:40px 0; }
  table { width:100%; border-collapse:collapse; font-size:14px; display:block; overflow-x:auto; }
  th, td { border:1px solid var(--line); padding:8px; text-align:left; vertical-align:top; }
  th { background:#efede6; } em { color:var(--muted); }
</style>
</head>
<body>
<header><a href="/">fishingdex</a></header>
<main>
${body}</main>
</body>
</html>
`;

// Cada idioma começa num título de nível 1 depois de um "---". Cada versão vira uma <section> com
// o lang certo, para o leitor de tela trocar a pronúncia (a página é pt-BR por padrão).
const SECTION_LANGS = [
  ['(English)', 'en'],
  ['(Español)', 'es'],
];
const langOf = (block) => {
  const heading = block.trimStart().split('\n', 1)[0];
  return SECTION_LANGS.find(([tag]) => heading.includes(tag))?.[1] ?? 'pt-BR';
};
const render = (src) =>
  src
    .split(/\n---\n+(?=# )/)
    .map((block) => `<section lang="${langOf(block)}">\n${marked.parse(block)}</section>\n`)
    .join('<hr>\n');

for (const { md, out, title } of PAGES) {
  const src = readFileSync(md, 'utf8')
    .replaceAll('\r\n', '\n')
    .replaceAll('(./privacy-policy.md)', '(/privacy.html)')
    .replaceAll('(./terms.md)', '(/terms.html)');
  writeFileSync(out, page(title, render(src)));
  console.log('✓', out);
}
