import type { Plan } from '@/entities/user';
import { useI18n } from '@/shared/i18n';
import { Badge } from '@/shared/ui';

import { planBadgeLabel, showsPlanBadge } from '../model/plan-badge';

/**
 * Selo do plano ao lado do nome (feed, rankings, perfil): Pro em primary com estrela e rótulo
 * de acessibilidade com "Pro". Free não mostra nada, a não ser com `showFree` (próprio perfil),
 * onde aparece com contorno.
 */
export function PlanBadge({ plan, showFree = false }: { plan: Plan; showFree?: boolean }) {
  const { t } = useI18n();
  if (!showsPlanBadge(plan, { showFree })) return null;
  return plan === 'pro' ? (
    <Badge
      label={t('plan.pro')}
      tone="primary"
      icon="star-fill"
      accessibilityLabel={planBadgeLabel(plan, t) ?? undefined}
    />
  ) : (
    <Badge label={t('plan.free')} tone="muted" />
  );
}
