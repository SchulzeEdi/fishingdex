// Mapa (ADR-0009): MapLibre GL JS + estilo gratuito do OpenFreeMap, numa página HTML que roda num
// WebView (Android) ou iframe (web). Sem chave do Google Maps. Sem regra de negócio: só pinos.

export interface LatLng {
  lat: number;
  lng: number;
}

export interface MapMarker extends LatLng {
  id: string;
  /** Só para leitores de tela (o nome nunca vira HTML). */
  title: string;
  /** Pino em destaque (ex.: Parceiro). */
  highlight?: boolean;
}

/** O que o app manda para a página do mapa. */
export interface MapPayload {
  markers: MapMarker[];
  user: LatLng | null;
  selectedId: string | null;
  /** Reenquadra nos pinos (só quando a lista muda, não ao selecionar). */
  fit: boolean;
  /** Centro quando não há pinos nem posição (ex.: o país do perfil). */
  fallback: LatLng & { zoom: number };
}

/** O que a página do mapa devolve. */
export type MapMessage = { type: 'ready' } | { type: 'select'; id: string | null } | { type: 'tap' } | { type: 'error' };

export interface MapTheme {
  dark: boolean;
  primary: string;
  highlight: string;
  background: string;
  surface: string;
}

export interface MapHtmlOptions {
  theme: MapTheme;
  /** false = mapa fixo (prévia na ficha); um toque avisa o app. */
  interactive: boolean;
}

const MAPLIBRE = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist';
export const MAP_STYLE_LIGHT = 'https://tiles.openfreemap.org/styles/liberty';
export const MAP_STYLE_DARK = 'https://tiles.openfreemap.org/styles/dark';

/** Só cores hex/rgb entram no CSS (os tokens do tema). */
const safeColor = (c: string) => (/^#[0-9a-fA-F]{3,8}$|^rgba?\([\d\s.,%]+\)$/.test(c) ? c : '#0e4d5c');

/** Centro e zoom padrão por país (sem pinos e sem posição). */
export function countryView(country: string | null | undefined): LatLng & { zoom: number } {
  if (country === 'AR') return { lat: -38.4, lng: -63.6, zoom: 3.4 };
  if (country === 'US') return { lat: 39.8, lng: -98.6, zoom: 2.9 };
  return { lat: -14.2, lng: -51.9, zoom: 3 };
}

/** Script injetado no WebView para atualizar os pinos (JSON é seguro como literal JS). */
export function setDataScript(payload: MapPayload): string {
  return `window.fdSetData && window.fdSetData(${JSON.stringify(payload)}); true;`;
}

/** Página completa do mapa. */
export function buildMapHtml({ theme, interactive }: MapHtmlOptions): string {
  const primary = safeColor(theme.primary);
  const highlight = safeColor(theme.highlight);
  const background = safeColor(theme.background);
  const surface = safeColor(theme.surface);
  const style = theme.dark ? MAP_STYLE_DARK : MAP_STYLE_LIGHT;
  return `<!doctype html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link href="${MAPLIBRE}/maplibre-gl.css" rel="stylesheet">
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: ${background}; }
  .pin { width: 22px; height: 22px; border-radius: 50%; border: 3px solid ${surface}; background: ${primary};
    box-shadow: 0 1px 4px rgba(0,0,0,.35); padding: 0; cursor: pointer; transition: transform .15s ease-out; }
  .pin.partner { width: 28px; height: 28px; background: ${highlight}; }
  .pin.selected { transform: scale(1.3); border-color: ${primary}; }
  .me { width: 16px; height: 16px; border-radius: 50%; background: #2a7fff; border: 3px solid #fff;
    box-shadow: 0 0 0 6px rgba(42,127,255,.25); }
  .maplibregl-ctrl-attrib { font-size: 10px; }
</style>
</head><body>
<div id="map" role="application"></div>
<script src="${MAPLIBRE}/maplibre-gl.js"></script>
<script>
(function () {
  var INTERACTIVE = ${interactive ? 'true' : 'false'};
  function send(msg) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg));
    else if (window.parent && window.parent !== window) window.parent.postMessage({ fishingdexMap: msg }, '*');
  }
  if (!window.maplibregl) { send({ type: 'error' }); return; }
  var map = new maplibregl.Map({
    container: 'map', style: '${style}', center: [-51.9, -14.2], zoom: 3,
    interactive: INTERACTIVE, attributionControl: { compact: true }
  });
  if (INTERACTIVE) map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  var pins = [], me = null, pending = null, loaded = false;
  function clear() { pins.forEach(function (p) { p.remove(); }); pins = []; if (me) { me.remove(); me = null; } }
  function apply(p) {
    clear();
    p.markers.forEach(function (m) {
      var el = document.createElement('button');
      el.className = 'pin' + (m.highlight ? ' partner' : '') + (m.id === p.selectedId ? ' selected' : '');
      el.setAttribute('aria-label', m.title);
      el.addEventListener('click', function (e) { e.stopPropagation(); send({ type: 'select', id: m.id }); });
      pins.push(new maplibregl.Marker({ element: el }).setLngLat([m.lng, m.lat]).addTo(map));
    });
    if (p.user) {
      var dot = document.createElement('div'); dot.className = 'me';
      me = new maplibregl.Marker({ element: dot }).setLngLat([p.user.lng, p.user.lat]).addTo(map);
    }
    if (!p.fit) return;
    var pts = p.markers.map(function (m) { return [m.lng, m.lat]; });
    if (p.user) pts.push([p.user.lng, p.user.lat]);
    if (pts.length === 0) { map.jumpTo({ center: [p.fallback.lng, p.fallback.lat], zoom: p.fallback.zoom }); return; }
    if (pts.length === 1) { map.jumpTo({ center: pts[0], zoom: INTERACTIVE ? 11 : 13 }); return; }
    var b = new maplibregl.LngLatBounds(pts[0], pts[0]);
    pts.forEach(function (q) { b.extend(q); });
    map.fitBounds(b, { padding: 48, maxZoom: 13, duration: 0 });
  }
  window.fdSetData = function (p) { if (!loaded) { pending = p; return; } apply(p); };
  map.on('load', function () { loaded = true; if (pending) { apply(pending); pending = null; } send({ type: 'ready' }); });
  map.on('click', function () { send(INTERACTIVE ? { type: 'select', id: null } : { type: 'tap' }); });
  map.on('error', function () { /* tile perdido não derruba o mapa */ });
  window.addEventListener('message', function (e) {
    if (e.data && e.data.fishingdexMapData) window.fdSetData(e.data.fishingdexMapData);
  });
  send({ type: 'ready' });
})();
</script>
</body></html>`;
}

/** Lê a mensagem da página (string no WebView, objeto no iframe). null = não é do mapa. */
export function parseMapMessage(data: unknown): MapMessage | null {
  let value: unknown = data;
  if (typeof data === 'string') {
    try {
      value = JSON.parse(data);
    } catch {
      return null;
    }
  }
  if (value && typeof value === 'object' && 'fishingdexMap' in value) value = (value as { fishingdexMap: unknown }).fishingdexMap;
  if (!value || typeof value !== 'object' || !('type' in value)) return null;
  const msg = value as { type: unknown; id?: unknown };
  if (msg.type === 'ready' || msg.type === 'tap' || msg.type === 'error') return { type: msg.type };
  if (msg.type === 'select') return { type: 'select', id: typeof msg.id === 'string' ? msg.id : null };
  return null;
}
