import { describe, expect, it } from 'vitest';

import { SPECIES_SEED } from './species.data';
import { speciesPhotoCredit, speciesPhotoUrl } from './species-photo';
import { SPECIES_PHOTOS } from './species-photos.data';

describe('speciesPhotoUrl', () => {
  it('aponta para a foto colorida e a cinza no site', () => {
    expect(speciesPhotoUrl('tucunare-acu')).toBe(
      'https://fishingdex.app/species-photos/tucunare-acu.webp',
    );
    expect(speciesPhotoUrl('tucunare-acu', 'gray')).toBe(
      'https://fishingdex.app/species-photos/tucunare-acu-gray.webp',
    );
  });

  it('espécie sem foto livre fica sem URL (o app mostra a silhueta)', () => {
    expect(speciesPhotoUrl('linguado')).toBeNull();
    expect(speciesPhotoCredit('linguado')).toBeNull();
    expect(speciesPhotoUrl('nao-existe', 'gray')).toBeNull();
  });
});

describe('créditos das fotos (ADR-0010)', () => {
  const credits = Object.entries(SPECIES_PHOTOS);

  it('só licenças livres para uso comercial, com autor e link de origem', () => {
    for (const [id, c] of credits) {
      expect(c.license, id).toMatch(/^(CC0|CC BY|CC BY-SA)( [\d.]+)?$|^Domínio público$/);
      expect(c.license, id).not.toMatch(/NC|ND/);
      expect(c.author.trim(), id).not.toBe('');
      expect(c.page, id).toMatch(/^https:\/\/(www\.inaturalist\.org|commons\.wikimedia\.org)\//);
    }
  });

  it('cobre o catálogo (só falta quem não tem foto livre da espécie certa)', () => {
    const ids = new Set(SPECIES_SEED.map((s) => s.id));
    for (const [id] of credits) expect(ids.has(id), id).toBe(true);
    expect(SPECIES_SEED.filter((s) => !SPECIES_PHOTOS[s.id]).map((s) => s.id)).toEqual([
      'linguado',
    ]);
  });
});
