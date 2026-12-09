import type { Plan } from '@/entities/user';

// D-16 (PRD-V1-02, T-17): o Free registra sem cota mensal e sem vídeo recompensado. O único teto
// de registro é o anti-spam do servidor (20 em 24 h, Free ou Pro — RNF-1, T-13), que não depende
// do plano e é explicado no erro `daily_limit_reached` (register-catch/model/save-error).

/** Modelo híbrido (CHG-005): todo mundo vê feed e ranking; Free vê com anúncios. */
export function canViewSocial(_plan: Plan): boolean {
  return true;
}
