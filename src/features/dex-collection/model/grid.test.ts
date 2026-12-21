import { describe, expect, it } from 'vitest';

import { dexCellWidth } from './grid';

const BASE = { contentMax: 480, horizontalPadding: 18, columns: 3 };

describe('dexCellWidth (BUG-005)', () => {
  it('divide a largura útil da lista entre as colunas', () => {
    // 392 de lista − 36 de padding = 356 → 118 por célula.
    expect(dexCellWidth({ ...BASE, listWidth: 392, windowWidth: 392 })).toBe(118);
  });

  it('antes da primeira medição usa a largura da tela', () => {
    expect(dexCellWidth({ ...BASE, listWidth: 0, windowWidth: 392 })).toBe(118);
  });

  it('nunca passa da coluna de conteúdo (tablet e site)', () => {
    expect(dexCellWidth({ ...BASE, listWidth: 1024, windowWidth: 1280 })).toBe(148);
  });

  it('as células sempre cabem na linha', () => {
    for (const w of [320, 360, 393, 411, 480]) {
      for (const columns of [2, 3]) {
        const cell = dexCellWidth({ ...BASE, columns, listWidth: w, windowWidth: w });
        expect(cell * columns).toBeLessThanOrEqual(w - 2 * BASE.horizontalPadding);
        expect(cell).toBeGreaterThan(80);
      }
    }
  });

  it('não devolve largura negativa nem divide por zero', () => {
    expect(dexCellWidth({ ...BASE, listWidth: 10, windowWidth: 10 })).toBe(0);
    expect(dexCellWidth({ ...BASE, columns: 0, listWidth: 392, windowWidth: 392 })).toBe(356);
  });
});
