// Gera public/places/{BR,AR,US}.json: cidades para o autocompletar do "Local" da captura (CHG-019).
// O site serve os arquivos; o app baixa só a lista do país do pescador e busca no aparelho.
// Fontes oficiais e abertas (créditos em public/creditos-fotos.html):
//   BR — IBGE, API de localidades (municípios)
//   AR — Georef / datos.gob.ar (localidades + municípios), CC BY 4.0
//   US — U.S. Census Bureau, Gazetteer 2024 (places), domínio público
// Uso: node scripts/places/gen-places.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

const OUT = 'public/places';
const IBGE = 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado';
const GEOREF = 'https://apis.datos.gob.ar/georef/api';
const CENSUS =
  'https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_place_national.zip';

// Nomes de província longos ou com vírgula (a vírgula separa cidade e estado na tela).
const AR_PROVINCE = {
  'Ciudad Autónoma de Buenos Aires': 'CABA',
  'Tierra del Fuego, Antártida e Islas del Atlántico Sur': 'Tierra del Fuego',
};

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} em ${url}`);
  return res;
}

/** Lê o único arquivo de um .zip (central directory → local header → deflate). */
function unzipSingle(buf) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('zip sem end of central directory');
  const cd = buf.readUInt32LE(eocd + 16);
  const method = buf.readUInt16LE(cd + 10);
  const size = buf.readUInt32LE(cd + 20);
  const local = buf.readUInt32LE(cd + 42);
  const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
  const data = buf.subarray(start, start + size);
  return method === 0 ? data : inflateRawSync(data);
}

/** Tira o tipo do lugar que o Census põe no fim do nome ("Orlando city", "Abanda CDP"). */
export function censusName(raw) {
  return raw
    .trim()
    .replace(/\s+\(balance\)$/, '')
    .replace(
      /\s+(city and borough|city|town|village|borough|CDP|municipality|comunidad|zona urbana|township|corporation|plantation|urban county|consolidated government|metropolitan government|unified government)$/i,
      '',
    )
    .trim();
}

function finish(country, pairs) {
  const seen = new Set();
  const places = [];
  for (const [name, admin] of pairs) {
    const n = name.trim();
    const a = admin.trim();
    if (!n || !a) continue;
    const key = `${n.toLowerCase()}|${a.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    places.push([n, a]);
  }
  places.sort((x, y) => x[0].localeCompare(y[0], 'pt') || x[1].localeCompare(y[1], 'pt'));
  writeFileSync(`${OUT}/${country}.json`, JSON.stringify({ v: 1, country, places }));
  console.log(`${country}: ${places.length} lugares`);
}

async function brazil() {
  const list = await (await get(IBGE)).json();
  finish(
    'BR',
    list.map((m) => [m['municipio-nome'], m['UF-sigla']]),
  );
}

async function argentina() {
  const pairs = [];
  for (const kind of ['localidades', 'municipios']) {
    const body = await (
      await get(`${GEOREF}/${kind}?max=5000&campos=nombre,provincia.nombre&formato=json`)
    ).json();
    if (body.total > body.cantidad)
      throw new Error(`${kind}: ${body.total} > ${body.cantidad}, paginar`);
    for (const p of body[kind])
      pairs.push([p.nombre, AR_PROVINCE[p.provincia.nombre] ?? p.provincia.nombre]);
  }
  finish('AR', pairs);
}

async function unitedStates() {
  const zip = Buffer.from(await (await get(CENSUS)).arrayBuffer());
  const [header, ...rows] = unzipSingle(zip).toString('utf8').split(/\r?\n/);
  const cols = header.split('\t').map((c) => c.trim());
  const usps = cols.indexOf('USPS');
  const name = cols.indexOf('NAME');
  finish(
    'US',
    rows
      .filter((r) => r.trim())
      .map((r) => {
        const c = r.split('\t');
        return [censusName(c[name]), c[usps].trim()];
      }),
  );
}

if (process.argv[1]?.endsWith('gen-places.mjs')) {
  mkdirSync(OUT, { recursive: true });
  await brazil();
  await argentina();
  await unitedStates();
}
