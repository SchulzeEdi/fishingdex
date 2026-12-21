"""Fotos reais das espécies da Dex (CHG-009, ADR-0010).

Busca candidatas com licença livre para uso comercial (CC0, CC BY, CC BY-SA) no iNaturalist e
no Wikimedia Commons, guarda a lista em scripts/species/.cache/candidates.json e gera:

  public/species-photos/<id>.webp        colorida (desbloqueada)
  public/species-photos/<id>-gray.webp   cinza (bloqueada; gerada aqui porque o filtro do
                                          Android só existe a partir do Android 12)
  src/entities/fish-species/model/species-photos.data.ts  créditos (autor, licença, link)

A escolha de cada espécie fica em scripts/species/photo-choices.json ({id: índice da candidata});
sem escolha, vale a 1ª. Uso:

  python scripts/species/fetch_photos.py candidates   # busca candidatas + folha de revisão
  python scripts/species/fetch_photos.py build        # baixa as escolhidas e gera os arquivos
"""

import html
import io
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
SPECIES_TS = ROOT / 'src/entities/fish-species/model/species.data.ts'
CACHE = ROOT / 'scripts/species/.cache'
CANDIDATES = CACHE / 'candidates.json'
CHOICES = ROOT / 'scripts/species/photo-choices.json'
OUT_DIR = ROOT / 'public/species-photos'
OUT_TS = ROOT / 'src/entities/fish-species/model/species-photos.data.ts'

UA = 'fishingdex-species-photos/1.0 (https://fishingdex.app; contato@fishingdex.app)'
ALLOWED_INAT = {'cc0': 'CC0', 'cc-by': 'CC BY', 'cc-by-sa': 'CC BY-SA'}
LICENSE_URL = {
    'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/',
    'CC BY': 'https://creativecommons.org/licenses/by/4.0/',
    'CC BY-SA': 'https://creativecommons.org/licenses/by-sa/4.0/',
}
MAX_SIDE = 640
PER_SPECIES = 6


def get_json(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except Exception:
            time.sleep(3 * (attempt + 1))
    raise RuntimeError(f'falhou: {url}')


def get_bytes(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def read_species():
    src = SPECIES_TS.read_text(encoding='utf-8')
    out = []
    for m in re.finditer(r"\{\s*id: '([^']+)',([\s\S]*?)\n  \}", src):
        body = m.group(2)
        sci = re.search(r"scientificName: '([^']+)'", body).group(1)
        name = re.search(r"namePt: '([^']+)'", body).group(1)
        out.append({'id': m.group(1), 'sci': sci, 'name': name})
    return out


def inat_author(attribution, fallback):
    m = re.match(r'\(c\)\s*(.+?),\s*(some|all|no) rights', attribution or '')
    return m.group(1).strip() if m else fallback


def inat_candidates(sci):
    q = urllib.parse.quote(sci)
    res = get_json(f'https://api.inaturalist.org/v1/taxa?q={q}&rank=species,subspecies&per_page=10')
    time.sleep(1)
    taxa = [t for t in res['results'] if t['name'].lower() == sci.lower()] or res['results'][:1]
    if not taxa:
        return []
    taxon = taxa[0]
    full = get_json(f"https://api.inaturalist.org/v1/taxa/{taxon['id']}")['results'][0]
    time.sleep(1)
    cands = []
    for tp in full.get('taxon_photos', []):
        p = tp['photo']
        lic = ALLOWED_INAT.get(p.get('license_code') or '')
        if lic:
            cands.append(inat_photo(p, lic, None))
    obs = get_json(
        f"https://api.inaturalist.org/v1/observations?taxon_id={taxon['id']}"
        '&photo_license=cc-by,cc-by-sa,cc0&quality_grade=research&order_by=votes&per_page=10'
    )
    time.sleep(1)
    for o in obs['results']:
        for p in o.get('photos', [])[:1]:
            lic = ALLOWED_INAT.get(p.get('license_code') or '')
            user = (o.get('user') or {})
            if lic:
                cands.append(inat_photo(p, lic, user.get('name') or user.get('login')))
    return cands


def inat_photo(p, lic, user_name):
    base = p.get('url') or p.get('medium_url')
    return {
        'source': 'iNaturalist',
        'thumb': re.sub(r'/(square|medium|small|large|original)\.', '/small.', base),
        'full': re.sub(r'/(square|medium|small|large|original)\.', '/large.', base),
        'author': inat_author(p.get('attribution'), user_name or 'iNaturalist'),
        'license': lic,
        'page': f"https://www.inaturalist.org/photos/{p['id']}",
    }


def commons_candidates(sci):
    q = urllib.parse.quote(f'{sci} filetype:bitmap')
    res = get_json(
        'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search'
        f'&gsrnamespace=6&gsrsearch={q}&gsrlimit=8&prop=imageinfo'
        '&iiprop=url|extmetadata|mime&iiurlwidth=1024'
    )
    cands = []
    for page in sorted((res.get('query') or {}).get('pages', {}).values(), key=lambda p: p.get('index', 99)):
        info = (page.get('imageinfo') or [{}])[0]
        meta = info.get('extmetadata') or {}
        short = (meta.get('LicenseShortName') or {}).get('value', '')
        lic = commons_license(short)
        if not lic or info.get('mime') not in ('image/jpeg', 'image/png'):
            continue
        artist = re.sub(r'<[^>]+>', '', html.unescape((meta.get('Artist') or {}).get('value', ''))).strip()
        cands.append({
            'source': 'Wikimedia Commons',
            'thumb': info.get('thumburl', '').replace('/1024px-', '/320px-'),
            'full': info.get('thumburl'),
            'author': artist or 'Wikimedia Commons',
            'license': lic,
            'page': info.get('descriptionurl'),
        })
    return cands


def commons_license(short):
    s = short.upper()
    if 'NC' in s or 'ND' in s:
        return None
    if s.startswith('CC0') or 'PUBLIC DOMAIN' in s or s.startswith('PD'):
        return 'CC0' if s.startswith('CC0') else 'Domínio público'
    m = re.match(r'CC BY(-SA)? ([\d.]+)', s)
    return f"CC BY{'-SA' if m.group(1) else ''} {m.group(2)}" if m else None


def resolve_author(c):
    """Nome de quem fez a foto quando a atribuição não traz (CC BY exige o crédito)."""
    author = c['author']
    if c['source'] == 'iNaturalist' and (author == 'iNaturalist' or 'cropped' in author):
        pid = c['page'].rsplit('/', 1)[1]
        obs = get_json(f'https://api.inaturalist.org/v1/observations?photo_id={pid}&per_page=1')['results']
        time.sleep(1)
        user = (obs[0].get('user') or {}) if obs else {}
        return user.get('name') or user.get('login') or author
    if c['source'] == 'Wikimedia Commons' and 'Unknown author' in author:
        title = urllib.parse.unquote(c['page'].rsplit('/', 1)[1])
        res = get_json(
            'https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo'
            '&iiprop=extmetadata&titles=' + urllib.parse.quote(title)
        )
        meta = list(res['query']['pages'].values())[0]['imageinfo'][0]['extmetadata']
        credit = re.sub(r'<[^>]+>', '', html.unescape((meta.get('Credit') or {}).get('value', ''))).strip()
        return credit or 'autor desconhecido'
    return author


def cmd_candidates():
    CACHE.mkdir(parents=True, exist_ok=True)
    data = json.loads(CANDIDATES.read_text('utf-8')) if CANDIDATES.exists() else {}
    for s in read_species():
        if s['id'] in data:
            continue
        try:
            cands = inat_candidates(s['sci'])
        except Exception as e:  # noqa: BLE001 — segue para a próxima espécie
            print('iNat erro', s['id'], e)
            cands = []
        if len(cands) < PER_SPECIES:
            try:
                cands += commons_candidates(s['sci'])
            except Exception as e:  # noqa: BLE001
                print('Commons erro', s['id'], e)
        seen, uniq = set(), []
        for c in cands:
            if c['full'] and c['full'] not in seen:
                seen.add(c['full'])
                uniq.append(c)
        data[s['id']] = {'sci': s['sci'], 'name': s['name'], 'candidates': uniq[:PER_SPECIES]}
        CANDIDATES.write_text(json.dumps(data, ensure_ascii=False, indent=1), 'utf-8')
        print(f"{s['id']}: {len(uniq[:PER_SPECIES])}", flush=True)
    write_sheet(data)


def write_sheet(data):
    choices = json.loads(CHOICES.read_text('utf-8')) if CHOICES.exists() else {}
    rows = []
    for i, (sid, d) in enumerate(data.items(), 1):
        pick = choices.get(sid, 0)
        imgs = ''.join(
            f'<figure class="{"pick" if k == pick else ""}"><img loading="lazy" src="{html.escape(c["thumb"])}">'
            f'<figcaption>{k} · {c["source"][:4]} · {html.escape(c["license"])}</figcaption></figure>'
            for k, c in enumerate(d['candidates'])
        ) or '<b>SEM CANDIDATA</b>'
        rows.append(f'<section id="{sid}"><h3>{i}. {sid} — {html.escape(d["name"])} <i>{d["sci"]}</i></h3>{imgs}</section>')
    (CACHE / 'sheet.html').write_text(
        '<!doctype html><meta charset="utf-8"><style>body{font:12px sans-serif;margin:8px}'
        'section{display:flex;gap:6px;align-items:flex-start;border-bottom:1px solid #ccc;padding:4px 0}'
        'h3{width:190px;flex:none;margin:0;font-size:12px}figure{margin:0;width:150px}'
        'img{width:150px;height:112px;object-fit:cover;display:block}figure.pick{outline:4px solid #e60}'
        'figcaption{font-size:10px}</style>' + ''.join(rows),
        'utf-8',
    )
    print('folha:', CACHE / 'sheet.html')


def cmd_build():
    data = json.loads(CANDIDATES.read_text('utf-8'))
    choices = json.loads(CHOICES.read_text('utf-8')) if CHOICES.exists() else {}
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    credits = {}
    for sid, d in data.items():
        pick = choices.get(sid, 0)
        if pick is None or not d['candidates']:
            print('sem foto:', sid)
            continue
        c = d['candidates'][pick]
        color, gray = OUT_DIR / f'{sid}.webp', OUT_DIR / f'{sid}-gray.webp'
        if '--force' in sys.argv or not (color.exists() and gray.exists()):
            img = Image.open(io.BytesIO(get_bytes(c['full'])))
            img = ImageOps.exif_transpose(img).convert('RGB')
            img.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
            img.save(color, 'WEBP', quality=72, method=6)
            ImageOps.grayscale(img).save(gray, 'WEBP', quality=68, method=6)
        credits[sid] = {k: c[k] for k in ('author', 'license', 'source', 'page')}
        credits[sid]['author'] = resolve_author(c)
        print('ok', sid, flush=True)
    lines = [
        '// Gerado por scripts/species/fetch_photos.py build — não edite à mão (CHG-009, ADR-0010).',
        '// Foto de referência de cada espécie: autor, licença (só CC0 / CC BY / CC BY-SA / domínio',
        '// público) e página de origem. Arquivos em public/species-photos/<id>.webp (+ -gray).',
        "import type { SpeciesPhotoCredit } from './species-photo';",
        '',
        'export const SPECIES_PHOTOS: Readonly<Record<string, SpeciesPhotoCredit>> = {',
    ]
    for sid, c in credits.items():
        lines.append(f'  {json.dumps(sid)}: {json.dumps(c, ensure_ascii=False)},')
    lines.append('};')
    OUT_TS.write_text('\n'.join(lines) + '\n', 'utf-8')
    write_credits_page(data, credits)
    print(len(credits), 'fotos')


def write_credits_page(data, credits):
    """Página pública com o crédito de cada foto (exigência das licenças CC BY / CC BY-SA)."""
    rows = []
    for sid, c in credits.items():
        lic = c['license']
        lic_url = LICENSE_URL.get(re.sub(r' [\d.]+$', '', lic))
        lic_html = f'<a href="{lic_url}">{html.escape(lic)}</a>' if lic_url else html.escape(lic)
        rows.append(
            f'<tr><td>{html.escape(data[sid]["name"])}<br><em>{html.escape(data[sid]["sci"])}</em></td>'
            f'<td>{html.escape(c["author"])}</td><td>{lic_html}</td>'
            f'<td><a href="{html.escape(c["page"])}">{html.escape(c["source"])}</a></td></tr>'
        )
    page = f"""<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Créditos das fotos e das cidades — fishingdex</title>
<style>
  :root {{ --primary:#0e4d5c; --ink:#0b1f24; --muted:#5a564c; --sand:#f7f5f0; --line:#e3dfd5; }}
  * {{ box-sizing: border-box; }}
  body {{ margin:0; background:var(--sand); color:var(--ink);
    font:16px/1.6 -apple-system, "Segoe UI", Roboto, Inter, Arial, sans-serif; }}
  header {{ background:var(--primary); color:var(--sand); padding:20px 16px; }}
  header a {{ color:var(--sand); text-decoration:none; font-weight:700; font-size:20px; }}
  main {{ max-width:860px; margin:0 auto; padding:24px 16px 64px; }}
  h1 {{ font-size:28px; line-height:1.2; }} a {{ color:var(--primary); }}
  table {{ width:100%; border-collapse:collapse; font-size:14px; display:block; overflow-x:auto; }}
  th, td {{ border:1px solid var(--line); padding:8px; text-align:left; vertical-align:top; }}
  th {{ background:#efede6; }} em {{ color:var(--muted); }}
</style>
</head>
<body>
<header><a href="/">fishingdex</a></header>
<main>
<h1>Créditos das fotos e das cidades</h1>
<p>As fotos da Coleção do fishingdex são de fotógrafos do iNaturalist e do Wikimedia Commons,
usadas sob licenças livres (CC0, CC BY, CC BY-SA ou domínio público). Obrigado a cada um.
As imagens foram reduzidas e, para as espécies ainda não capturadas, convertidas para tons de
cinza. Cada linha leva à foto original.</p>
<table>
<tr><th>Espécie</th><th>Autor</th><th>Licença</th><th>Fonte</th></tr>
{''.join(rows)}
</table>
<h2>Nomes de cidades</h2>
<p>As cidades sugeridas no campo "Local" do registro de captura vêm de listas oficiais e abertas:
municípios do Brasil do <a href="https://servicodados.ibge.gov.br/api/docs/localidades">IBGE</a>;
localidades e municípios da Argentina do <a href="https://datosgobar.github.io/georef-ar-api/">Georef — datos.gob.ar</a>
(<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>); e cidades dos EUA do
<a href="https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html">U.S. Census Bureau, Gazetteer 2024</a>
(domínio público). Os nomes foram só reunidos e padronizados (sem o tipo do lugar, como "city" ou "CDP").</p>
</main>
</body>
</html>
"""
    (ROOT / 'public/creditos-fotos.html').write_text(page, 'utf-8')


if __name__ == '__main__':
    {'candidates': cmd_candidates, 'build': cmd_build, 'sheet': lambda: write_sheet(json.loads(CANDIDATES.read_text('utf-8')))}[
        sys.argv[1] if len(sys.argv) > 1 else 'candidates'
    ]()
