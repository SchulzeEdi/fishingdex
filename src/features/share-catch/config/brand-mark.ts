// Marca do fishingdex (assets/brand/mark.svg — a do ícone do app): peixe areia sobre duas ondas
// accent, com o disco do prêmio (highlight). Mesma geometria do SVG, sem aproximar; o viewBox foi
// recortado na arte (o SVG original reserva a zona segura do adaptive icon).

export interface MarkPath {
  d: string;
  /** Translação e escala do <g>/<path> do SVG original. */
  x: number;
  y: number;
  scale: number;
  evenOdd?: boolean;
}

export interface BrandMark {
  /** Recorte quadrado em volta da arte (x, y, lado), na grade 1024 do SVG. */
  viewBox: { x: number; y: number; size: number };
  fish: readonly MarkPath[];
  waves: readonly MarkPath[];
  /** Traço das ondas na grade 24 (antes da escala). */
  waveStroke: number;
  prize: { cx: number; cy: number; r: number };
}

export const BRAND_MARK: BrandMark = {
  viewBox: { x: 264, y: 264, size: 496 },
  fish: [
    {
      d: 'M2 21C9 9 28 4 42 13.5L58 4v34l-16-9.5C28 38 9 33 2 21z M14.2 19.5a2.2 2.2 0 1 0-4.4 0a2.2 2.2 0 1 0 4.4 0z',
      x: 272,
      y: 280,
      scale: 8,
      evenOdd: true,
    },
    { d: 'M20 10.5C23 4.5 31 2.5 37 5l-3 6.5z', x: 272, y: 280, scale: 8 },
  ],
  waves: [
    { d: 'M3 8c2 0 2-1.5 4.5-1.5S9.5 8 12 8s2-1.5 4.5-1.5S18.5 8 21 8', x: 213.2, y: 460.8, scale: 24.9 },
    { d: 'M3 8c2 0 2-1.5 4.5-1.5S9.5 8 12 8s2-1.5 4.5-1.5S18.5 8 21 8', x: 213.2, y: 525.8, scale: 24.9 },
  ],
  waveStroke: 1.25,
  prize: { cx: 322, cy: 318, r: 30 },
};
