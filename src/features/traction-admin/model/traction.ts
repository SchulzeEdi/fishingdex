/**
 * Painel de tração (PRD-V1-02 RF-9, D-22): leitura tipada do JSON da RPC `admin_traction`.
 * As definições de cada número (janela `since`, semanas em UTC, quem é "pescador") estão no
 * comentário da função em `supabase/migrations/20261212120200_tracao.sql`.
 */

/** País da conta (ou do pesqueiro); `null` = conta sem país. */
export type TractionCountry = 'BR' | 'AR' | 'US' | null;

/** Uma semana da série (segunda 00:00 UTC), da mais antiga para a atual. */
export interface TractionWeek {
  /** 'YYYY-MM-DD' da segunda-feira que abre a semana (UTC). */
  weekStart: string;
  catches: number;
  atFishery: number;
  newAccounts: number;
  shares: number;
}

/** Recorte por país: sempre BR, AR, US e sem país, nessa ordem. */
export interface TractionByCountry {
  country: TractionCountry;
  accounts: number;
  withTwoPlusCatches: number;
  catches: number;
  atFishery: number;
  shares: number;
  pro: number;
  fisheriesApproved: number;
  partnersActive: number;
}

export interface Traction {
  generatedAt: string;
  /** Início da janela (ISO) ou `null` = desde sempre. */
  since: string | null;
  weeks: number;
  accounts: {
    /** Pescadores (sem contas internas e sem banidas), estado atual. */
    total: number;
    createdSince: number;
    withCatches: number;
    /** Meta D-22: pescadores com 2 ou mais capturas na janela. */
    withTwoPlusCatches: number;
    banned: number;
  };
  catches: {
    total: number;
    atFishery: number;
    /** % marcadas em pesqueiro (1 casa); `null` sem capturas na janela. */
    atFisheryPct: number | null;
  };
  catchesPerWeek: TractionWeek[];
  shares: { total: number; sharers: number; catches: number };
  subscribers: { pro: number };
  fisheries: { approved: number; partnersActive: number; ownedByInternal: number };
  byCountry: TractionByCountry[];
}

type Json = Record<string, unknown>;

const obj = (v: unknown): Json =>
  v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {};
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};
const numOrNull = (v: unknown): number | null =>
  v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v);
const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const country = (v: unknown): TractionCountry =>
  v === 'BR' || v === 'AR' || v === 'US' ? v : null;

function toWeek(raw: unknown): TractionWeek {
  const w = obj(raw);
  return {
    weekStart: text(w.week_start),
    catches: num(w.catches),
    atFishery: num(w.at_fishery),
    newAccounts: num(w.new_accounts),
    shares: num(w.shares),
  };
}

function toCountry(raw: unknown): TractionByCountry {
  const c = obj(raw);
  return {
    country: country(c.country),
    accounts: num(c.accounts),
    withTwoPlusCatches: num(c.with_2plus_catches),
    catches: num(c.catches),
    atFishery: num(c.at_fishery),
    shares: num(c.shares),
    pro: num(c.pro),
    fisheriesApproved: num(c.fisheries_approved),
    partnersActive: num(c.partners_active),
  };
}

/** Converte o JSON de `admin_traction` (snake_case) no modelo do app; campo ausente vira 0. */
export function parseTraction(raw: unknown): Traction {
  const r = obj(raw);
  const accounts = obj(r.accounts);
  const catches = obj(r.catches);
  const shares = obj(r.shares);
  const fisheries = obj(r.fisheries);
  return {
    generatedAt: text(r.generated_at),
    since: typeof r.since === 'string' ? r.since : null,
    weeks: num(r.weeks),
    accounts: {
      total: num(accounts.total),
      createdSince: num(accounts.created_since),
      withCatches: num(accounts.with_catches),
      withTwoPlusCatches: num(accounts.with_2plus_catches),
      banned: num(accounts.banned),
    },
    catches: {
      total: num(catches.total),
      atFishery: num(catches.at_fishery),
      atFisheryPct: numOrNull(catches.at_fishery_pct),
    },
    catchesPerWeek: list(r.catches_per_week).map(toWeek),
    shares: {
      total: num(shares.total),
      sharers: num(shares.sharers),
      catches: num(shares.catches),
    },
    subscribers: { pro: num(obj(r.subscribers).pro) },
    fisheries: {
      approved: num(fisheries.approved),
      partnersActive: num(fisheries.partners_active),
      ownedByInternal: num(fisheries.owned_by_internal),
    },
    byCountry: list(r.by_country).map(toCountry),
  };
}
