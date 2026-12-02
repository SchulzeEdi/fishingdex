import { describe, expect, it } from 'vitest';

import { emptyFisheryForm, formFromFishery, toggleItem, validateFisheryForm, type FisheryFormInput } from './fishery-form';

const valid = (patch: Partial<FisheryFormInput> = {}): FisheryFormInput => ({
  ...emptyFisheryForm('BR'),
  name: '  Pesqueiro   do Jorge ',
  city: 'Rio do Sul',
  state: 'SC',
  coordinates: '-27.2142, -49.6431',
  whatsapp: '(47) 99999-0000',
  ...patch,
});

describe('validateFisheryForm', () => {
  it('monta o que vai para o banco', () => {
    const r = validateFisheryForm(
      valid({
        kind: 'harvest',
        camping: true,
        entryPrice: '30',
        pricePerKg: '25,9',
        campingPrice: '40.5',
        instagram: '@pesqueirodojorge',
        amenities: ['parking', 'restaurant'],
        species: ['tilapia', 'dourado', 'tilapia'],
        description: '  Tanques de tilápia  ',
      }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toMatchObject({
      name: 'Pesqueiro do Jorge',
      kind: 'harvest',
      lat: -27.2142,
      lng: -49.6431,
      whatsapp: '5547999990000',
      instagram: 'pesqueirodojorge',
      entry_price: 30,
      price_per_kg: 25.9,
      camping_price: 40.5,
      currency: 'BRL',
      state: 'SC',
      address: null,
      opening_hours: null,
      description: 'Tanques de tilápia',
    });
    // ordem da lista oficial, sem repetição
    expect(r.value.amenities).toEqual(['restaurant', 'parking']);
    expect(r.value.species).toEqual(['tilapia', 'dourado']);
  });

  it('preço de camping some sem camping; moeda segue o país', () => {
    const r = validateFisheryForm(valid({ camping: false, campingPrice: '50', country: 'US', whatsapp: '(504) 555-0100' }));
    expect(r.ok && r.value.camping_price).toBe(null);
    expect(r.ok && r.value.currency).toBe('USD');
  });

  it('obrigatórios', () => {
    const r = validateFisheryForm(emptyFisheryForm('BR'));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toEqual({ name: 'required', city: 'required', coordinates: 'required', whatsapp: 'required' });
  });

  it('formatos inválidos', () => {
    const r = validateFisheryForm(
      valid({
        name: 'A',
        coordinates: 'Rio do Sul',
        whatsapp: '9999',
        instagram: 'nome com espaço',
        entryPrice: 'trinta',
        pricePerKg: '-1',
        campingPrice: '999999',
      }),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toEqual({
      name: 'tooShort',
      coordinates: 'invalid',
      whatsapp: 'invalid',
      instagram: 'invalid',
      entryPrice: 'invalid',
      pricePerKg: 'invalid',
      campingPrice: 'invalid',
    });
  });

  it('só o Instagram errado já reprova', () => {
    const r = validateFisheryForm(valid({ instagram: '@@@' }));
    expect(r.ok).toBe(false);
  });

  it('limita fotos a 6 e corta textos longos', () => {
    const photos = Array.from({ length: 8 }, (_, i) => `https://x.supabase.co/p${i}.jpg`);
    const r = validateFisheryForm(valid({ photos, description: 'a'.repeat(700), openingHours: 'b'.repeat(200) }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.photos).toHaveLength(6);
    expect(r.value.description).toHaveLength(600);
    expect(r.value.opening_hours).toHaveLength(120);
  });
});

describe('formFromFishery', () => {
  it('volta ao formulário (ida e volta mantém os dados)', () => {
    const form = formFromFishery({
      name: 'Lagoa Azul',
      kind: 'sport',
      country: 'BR',
      city: 'Blumenau',
      state: null,
      address: null,
      lat: -26.9194,
      lng: -49.0661,
      whatsapp: '5547988880000',
      instagram: null,
      camping: false,
      entryPrice: 20,
      pricePerKg: null,
      campingPrice: null,
      amenities: ['parking'],
      openingHours: null,
      description: null,
      species: ['traira'],
      photos: [],
    });
    expect(form).toMatchObject({ city: 'Blumenau', state: '', entryPrice: '20', pricePerKg: '', coordinates: '-26.91940, -49.06610' });
    const r = validateFisheryForm(form);
    expect(r.ok && r.value).toMatchObject({ whatsapp: '5547988880000', entry_price: 20, lat: -26.9194, species: ['traira'] });
  });
});

describe('toggleItem', () => {
  it('liga e desliga', () => {
    expect(toggleItem(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleItem(['a', 'b'], 'a')).toEqual(['b']);
  });
});
