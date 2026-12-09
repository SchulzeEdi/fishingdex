import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRewardedAd } from 'react-native-google-mobile-ads';

import { showAlert } from '@/shared/device';
import { useI18n } from '@/shared/i18n';
import { AppText, Button, spacing } from '@/shared/ui';

import { adUnits } from '../api/ads';
import { claimAdReward, MAX_AD_REWARDS_PER_MONTH } from '../api/rewards.api';
import { useAdsReady } from '../model/ads-store';

interface RewardButtonProps {
  /** Capturas extras já ganhas neste mês. */
  earned: number;
  /** Chamado com o novo total do mês quando o servidor confirma a recompensa. */
  onGranted: (total: number) => void;
}

/** "Assistir vídeo e ganhar +1 captura" (Free). A pessoa escolhe assistir; nunca é forçado. */
export function RewardButton({ earned, onGranted }: RewardButtonProps) {
  const { t } = useI18n();
  const ready = useAdsReady();
  const exhausted = earned >= MAX_AD_REWARDS_PER_MONTH;
  const ad = useRewardedAd({ adUnitId: adUnits.rewarded, autoLoad: ready && !exhausted });
  const [claiming, setClaiming] = useState(false);
  const claimed = useRef(false);
  const { earnedReward, status, load } = ad;

  useEffect(() => {
    if (status === 'loading') claimed.current = false;
    if (status === 'closed' && !exhausted) load();
  }, [status, exhausted, load]);

  useEffect(() => {
    if (!earnedReward || claimed.current) return;
    claimed.current = true;
    setClaiming(true);
    claimAdReward()
      .then(({ outcome, total }) => {
        if (outcome === 'granted') {
          onGranted(total);
          showAlert(t('ads.rewardTitle'), t('ads.rewardEarned'));
        } else {
          showAlert(t('ads.rewardTitle'), t(outcome === 'limit' ? 'ads.rewardLimit' : 'ads.rewardTooSoon'));
        }
      })
      .catch(() => showAlert(t('ads.rewardTitle'), t('error.unknown')))
      .finally(() => setClaiming(false));
  }, [earnedReward, onGranted, t]);

  if (exhausted) {
    return (
      <AppText variant="caption" tone="textMuted" align="center">
        {t('ads.rewardLimit')}
      </AppText>
    );
  }

  const unavailable = !ready || status === 'no-fill' || status === 'error';
  return (
    <View style={styles.wrap}>
      <Button
        label={t('ads.rewardCta')}
        variant="secondary"
        icon="plus"
        block
        loading={claiming || (ready && (status === 'loading' || status === 'idle'))}
        disabled={unavailable}
        onPress={() => ad.show()}
      />
      <AppText variant="caption" tone="textMuted" align="center">
        {unavailable ? t('ads.rewardUnavailable') : t('ads.rewardHelp', { left: MAX_AD_REWARDS_PER_MONTH - earned })}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
});
