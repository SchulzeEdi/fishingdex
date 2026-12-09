import { useState } from 'react';

import { fetchFishery } from '@/entities/fishery';
import { showAlert } from '@/shared/device';
import { useI18n } from '@/shared/i18n';
import { Button, type ButtonVariant } from '@/shared/ui';

import { fetchMonthRank, logCatchShare } from '../api/share-catch.api';
import { shareCardLines, type ShareCatch } from '../model/share-card';
import { shareCatch } from '../model/share-flow';
// card-renderer.tsx no app, card-renderer.web.tsx no site (o Metro escolhe pela plataforma).
import { useCardRenderer } from './card-renderer';

interface ShareCatchButtonProps {
  /** A captura (só a própria: tela da captura e confirmação do registro). */
  entry: ShareCatch;
  /** Nome da espécie no idioma do app. */
  speciesName: string;
  anglerName?: string | null;
  /** Pesqueiro já conhecido (confirmação logo depois de registrar); senão é buscado pelo id. */
  fisheryName?: string | null;
  variant?: ButtonVariant;
  block?: boolean;
  disabled?: boolean;
}

/**
 * "Compartilhar" (T-19, PRD-V1-02 RF-4/D-20): gera no aparelho a imagem da captura com a marca e
 * o `fishingdex.app` e abre a folha de compartilhar do sistema (no site, Web Share ou download).
 * Cada toque conta no painel (`log_catch_share`) sem atrasar nem impedir o compartilhamento.
 */
export function ShareCatchButton({
  entry,
  speciesName,
  anglerName,
  fisheryName,
  variant = 'secondary',
  block = true,
  disabled,
}: ShareCatchButtonProps) {
  const { t, locale } = useI18n();
  const renderer = useCardRenderer();
  const [busy, setBusy] = useState(false);

  const share = async () => {
    setBusy(true);
    try {
      const { outcome } = await shareCatch(
        { catch: entry, speciesName, anglerName },
        {
          logShare: logCatchShare,
          loadMonthRank: () => fetchMonthRank(entry.id),
          loadFisheryName: async () =>
            fisheryName ??
            (entry.fisheryId ? ((await fetchFishery(entry.fisheryId))?.name ?? null) : null),
          // Foto (e fontes, no site) começam a carregar no toque, junto com as buscas (RNF-3).
          prepare: renderer.prepare,
          render: (card, prepared) =>
            renderer.render(card, shareCardLines(card, locale, t), prepared),
          deliver: (image) => renderer.deliver(image, t('share.dialogTitle')),
        },
      );
      if (outcome === 'downloaded') {
        showAlert(t('share.downloadedTitle'), t('share.downloadedMessage'));
      } else if (outcome === 'unavailable') {
        showAlert(t('share.errorTitle'), t('share.unavailable'));
      }
    } catch {
      showAlert(t('share.errorTitle'), t('share.errorMessage'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        label={t('share.action')}
        icon="share"
        variant={variant}
        block={block}
        disabled={disabled}
        loading={busy}
        accessibilityHint={t('share.hint')}
        onPress={() => void share()}
      />
      {renderer.element}
    </>
  );
}
