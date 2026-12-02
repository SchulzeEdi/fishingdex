import { describe, expect, it } from 'vitest';

import { MAP_STYLE_DARK, MAP_STYLE_LIGHT, buildMapHtml, countryView, parseMapMessage, setDataScript } from './map-html';

const theme = { dark: false, primary: '#0e4d5c', highlight: '#f2a33a', background: '#f7f5f0', surface: '#ffffff' };

describe('buildMapHtml', () => {
  it('usa o estilo do tema e as cores do design system', () => {
    const light = buildMapHtml({ theme, interactive: true });
    expect(light).toContain(MAP_STYLE_LIGHT);
    expect(light).toContain('background: #0e4d5c');
    expect(light).toContain('var INTERACTIVE = true');
    const dark = buildMapHtml({ theme: { ...theme, dark: true }, interactive: false });
    expect(dark).toContain(MAP_STYLE_DARK);
    expect(dark).toContain('var INTERACTIVE = false');
  });

  it('não deixa CSS estranho entrar pelas cores', () => {
    const html = buildMapHtml({ theme: { ...theme, primary: 'red;}</style><script>x</script>' }, interactive: true });
    expect(html).not.toContain('<script>x</script>');
    expect(html).toContain('background: #0e4d5c');
    expect(buildMapHtml({ theme: { ...theme, surface: 'rgba(0, 0, 0, 0.5)' }, interactive: true })).toContain('rgba(0, 0, 0, 0.5)');
  });
});

describe('setDataScript', () => {
  it('passa os dados como JSON (nome com aspas não quebra o script)', () => {
    const script = setDataScript({
      markers: [{ id: 'a', lat: -27, lng: -49, title: 'Lagoa "do" Zé' }],
      user: null,
      selectedId: null,
      fit: true,
      fallback: { lat: 0, lng: 0, zoom: 3 },
    });
    expect(script.startsWith('window.fdSetData && window.fdSetData(')).toBe(true);
    expect(script).toContain('\\"do\\"');
    expect(script.endsWith('true;')).toBe(true);
  });
});

describe('parseMapMessage', () => {
  it('lê do WebView (string) e do iframe (objeto)', () => {
    expect(parseMapMessage('{"type":"ready"}')).toEqual({ type: 'ready' });
    expect(parseMapMessage({ fishingdexMap: { type: 'select', id: 'x' } })).toEqual({ type: 'select', id: 'x' });
    expect(parseMapMessage({ fishingdexMap: { type: 'select', id: 3 } })).toEqual({ type: 'select', id: null });
    expect(parseMapMessage('{"type":"tap"}')).toEqual({ type: 'tap' });
    expect(parseMapMessage('{"type":"error"}')).toEqual({ type: 'error' });
  });

  it('ignora o que não é do mapa', () => {
    expect(parseMapMessage('não é json')).toBeNull();
    expect(parseMapMessage({ outra: 1 })).toBeNull();
    expect(parseMapMessage('{"type":"hack"}')).toBeNull();
    expect(parseMapMessage(null)).toBeNull();
  });
});

describe('countryView', () => {
  it('centro por país, Brasil por padrão', () => {
    expect(countryView('AR').lat).toBeLessThan(-30);
    expect(countryView('US').lat).toBeGreaterThan(30);
    expect(countryView(null)).toEqual(countryView('BR'));
  });
});
