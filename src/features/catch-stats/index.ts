// Estatísticas do pescador (T-20 · RF-5 · D-19): só as capturas do próprio usuário, Pro.
export { fetchMyCatchStats } from './api/catch-stats.api';
export {
  HOUR_BANDS,
  MIN_CATCHES_FOR_STATS,
  canFetchStats,
  isProRequired,
  missingCatches,
  missingLabel,
  statsGate,
  type CatchStats,
  type HourBand,
  type MonthPoint,
  type StatItem,
  type StatsGate,
} from './model/stats';
export { sampleStats } from './model/sample';
export { CatchStatsEntry } from './ui/stats-entry';
export { StatsPanel } from './ui/stats-panel';
