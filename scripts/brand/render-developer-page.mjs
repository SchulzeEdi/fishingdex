// Gera as imagens da página de desenvolvedor da Google Play a partir da marca:
//   - ícone do desenvolvedor 512×512
//   - imagem de cabeçalho 4096×2304 (16:9)
// Uso (resvg não fica nas deps do projeto):
//   npm i --no-save @resvg/resvg-js && node scripts/brand/render-developer-page.mjs [pasta-de-saída]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const out = process.argv[2] ?? 'docs/release/store-assets';
const C = { primary: '#0e4d5c', deep: '#0a3a45', sand: '#f7f5f0', accent: '#21c0a8', highlight: '#ff7a1a' };
const fill = (svg, map) => Object.entries(map).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), svg);
const mark = fill(readFileSync('assets/brand/mark.svg', 'utf8').replace(/<!--[\s\S]*?-->/, ''), {
  FISH: C.sand,
  WAVE: C.accent,
  PRIZE: C.highlight,
});
const markInner = mark.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

const fonts = {
  font: {
    loadSystemFonts: false,
    fontFiles: [
      'node_modules/@expo-google-fonts/sora/700Bold/Sora_700Bold.ttf',
      'node_modules/@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf',
    ],
    defaultFontFamily: 'Inter',
  },
};

function png(svg, width, file, opts = {}) {
  const buf = new Resvg(svg, { fitTo: { mode: 'width', value: width }, ...opts }).render().asPng();
  writeFileSync(join(out, file), buf);
  console.log(`✓ ${join(out, file)} (${Math.round(buf.length / 1024)} KB)`);
}

// Fileira de "escamas" (meios-círculos) do motivo da capa do design system.
function scallops(y, r, offset, color) {
  let d = '';
  for (let x = -2 * r + offset; x < 1600 + 2 * r; x += 2 * r) d += `M${x} ${y}a${r} ${r} 0 0 1 ${2 * r} 0z`;
  return `<path fill="${color}" d="${d}"/>`;
}

mkdirSync(out, { recursive: true });

// Ícone do desenvolvedor: a marca sobre o fundo primário (mesmo do ícone do app).
png(
  mark.replace(/(<svg[^>]*>)/, `$1<rect width="1024" height="1024" fill="${C.primary}"/>`),
  512,
  'developer-icon-512.png',
);

// Cabeçalho 16:9. O conteúdo fica no centro (a Play corta as bordas em telas estreitas).
const header = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.primary}"/>
      <stop offset="1" stop-color="${C.deep}"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#bg)"/>
  ${scallops(800, 36, 0, '#11586a')}
  ${scallops(850, 36, 36, '#136274')}
  ${scallops(900, 36, 0, '#166c7e')}
  <circle cx="1390" cy="170" r="22" fill="${C.highlight}" opacity="0.9"/>
  <circle cx="230" cy="690" r="12" fill="${C.accent}" opacity="0.6"/>
  <svg x="105" y="190" width="460" height="460" viewBox="0 0 1024 1024">${markInner}</svg>
  <text x="530" y="455" font-family="Sora" font-weight="700" font-size="132" letter-spacing="-3" fill="${C.sand}">fishingdex</text>
  <text x="537" y="530" font-family="Inter" font-weight="500" font-size="42" fill="${C.accent}">Pesque. Colecione. Dispute o maior peixe.</text>
</svg>`;
png(header, 4096, 'developer-header-4096x2304.png', fonts);
