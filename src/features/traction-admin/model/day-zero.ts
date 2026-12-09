/**
 * Dia 0 do painel (início da janela `p_since` de `admin_traction`). Guardado como 'AAAA-MM-DD';
 * vazio (`null`) = desde sempre. Para a meta D-22, é o dia em que a 1.2.0 foi publicada.
 */
import type { Locale } from '@/shared/i18n';
import { createPersistedStore } from '@/shared/lib';

export type DayZeroResult =
  { ok: true; day: string | null } | { ok: false; error: 'invalid' | 'future' };

const ISO_DAY = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const LOCAL_DAY = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;

const pad = (n: number) => String(n).padStart(2, '0');

/** Data local válida no calendário (31/02 não existe) ou `null`. */
function toLocalDate(y: number, m: number, d: number): Date | null {
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
    ? date
    : null;
}

function isoOf(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 'AAAA-MM-DD' válido → data local à meia-noite; qualquer outra coisa → `null`. */
function fromIso(day: string): Date | null {
  const m = ISO_DAY.exec(day);
  return m ? toLocalDate(Number(m[1]), Number(m[2]), Number(m[3])) : null;
}

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/**
 * Lê o dia 0 digitado: 'dd/mm/aaaa' (pt/es), 'mm/dd/aaaa' (en) ou 'aaaa-mm-dd' (qualquer idioma).
 * Vazio = desde sempre. Data no futuro é recusada (a janela ficaria vazia).
 */
export function parseDayZero(input: string, locale: Locale, now: Date = new Date()): DayZeroResult {
  const text = input.trim();
  if (text === '') return { ok: true, day: null };
  let date: Date | null = null;
  const iso = ISO_DAY.exec(text);
  const local = LOCAL_DAY.exec(text);
  if (iso) {
    date = toLocalDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  } else if (local) {
    const [a, b, y] = [Number(local[1]), Number(local[2]), Number(local[3])];
    date = locale === 'en' ? toLocalDate(y, a, b) : toLocalDate(y, b, a);
  }
  if (!date) return { ok: false, error: 'invalid' };
  if (date.getTime() > startOfDay(now).getTime()) return { ok: false, error: 'future' };
  return { ok: true, day: isoOf(date) };
}

/** 'AAAA-MM-DD' → 'dd/mm/aaaa' (pt/es) ou 'mm/dd/aaaa' (en), para mostrar e editar. */
export function formatDayZero(day: string | null, locale: Locale): string {
  const date = day ? fromIso(day) : null;
  if (!date) return '';
  const d = pad(date.getDate());
  const m = pad(date.getMonth() + 1);
  return locale === 'en' ? `${m}/${d}/${date.getFullYear()}` : `${d}/${m}/${date.getFullYear()}`;
}

/**
 * `p_since` da RPC: meia-noite do dia 0 no fuso do aparelho do admin, em ISO. Sem dia 0 (ou valor
 * salvo inválido) = `null` (desde sempre).
 */
export function dayZeroToSince(day: string | null): string | null {
  const date = day ? fromIso(day) : null;
  return date ? date.toISOString() : null;
}

/** Quantos dias se passaram desde o dia 0 (o próprio dia 0 = 0); `null` sem dia 0. */
export function daysSinceDayZero(day: string | null, now: Date = new Date()): number | null {
  const date = day ? fromIso(day) : null;
  if (!date) return null;
  // Conta pelos dias do calendário (em UTC) para a troca de horário de verão não errar 1 dia.
  const diff =
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) -
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.max(0, Math.round(diff / 86_400_000));
}

interface DayZeroState {
  day: string | null;
}

/** Escolha do dia 0 guardada só no aparelho (o fundador lê o painel toda semana com o mesmo dia). */
export const dayZeroStore = createPersistedStore<DayZeroState>({
  key: 'fishingdex.traction-day-zero',
  version: 1,
  initial: { day: null },
});

export function setDayZero(day: string | null): void {
  const next = day && fromIso(day) ? day : null;
  dayZeroStore.setState((s) => (s.day === next ? s : { day: next }));
}

/** Lê a escolha salva uma vez (a tela só busca os números depois disso). */
export async function loadDayZero(): Promise<void> {
  if (!dayZeroStore.isHydrated()) await dayZeroStore.hydrate();
}
