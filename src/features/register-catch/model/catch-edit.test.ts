import { describe, expect, it } from 'vitest';

import { decimalText, resolvePhotoEdit } from './catch-edit';

describe('resolvePhotoEdit', () => {
  const url = 'https://x.supabase.co/storage/v1/object/public/catch-photos/u/p.jpg';

  it('mantém, remove ou troca a foto', () => {
    expect(resolvePhotoEdit(url, url)).toEqual({ kind: 'keep' });
    expect(resolvePhotoEdit(null, null)).toEqual({ kind: 'keep' });
    expect(resolvePhotoEdit(undefined, null)).toEqual({ kind: 'keep' });
    expect(resolvePhotoEdit(url, null)).toEqual({ kind: 'remove' });
    expect(resolvePhotoEdit(url, 'file:///nova.jpg')).toEqual({
      kind: 'new',
      localUri: 'file:///nova.jpg',
    });
    expect(resolvePhotoEdit(null, 'file:///nova.jpg')).toEqual({
      kind: 'new',
      localUri: 'file:///nova.jpg',
    });
  });
});

describe('decimalText', () => {
  it('usa a vírgula em pt/es e o ponto em en', () => {
    expect(decimalText(45.5, 'pt')).toBe('45,5');
    expect(decimalText(45.5, 'es')).toBe('45,5');
    expect(decimalText(45.5, 'en')).toBe('45.5');
    expect(decimalText(40, 'pt')).toBe('40');
    expect(decimalText(undefined, 'pt')).toBe('');
  });
});
