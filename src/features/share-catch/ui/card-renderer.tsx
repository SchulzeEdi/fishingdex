import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { CARD_PIXELS } from '../lib/card-layout';
import type { ShareCard, ShareCardLines } from '../model/share-card';
import type { ShareOutcome } from '../model/share-flow';
import { CARD_JPEG_QUALITY, RENDER_TIMEOUT_MS, type CardRenderer } from './renderer-types';
import { ShareCardView } from './share-card-view';

interface Job {
  id: number;
  lines: ShareCardLines;
  photoUrl: string | null;
}

interface Pending {
  id: number;
  resolve: (uri: string) => void;
  reject: (error: unknown) => void;
  timer: ReturnType<typeof setTimeout>;
}

/**
 * App (T-19 CA-4): monta o card fora da tela, espera a foto, captura em 1080 × 1350 px com o
 * react-native-view-shot (arquivo temporário no aparelho, nada sobe para servidor) e abre a folha
 * de compartilhar do sistema com o expo-sharing (WhatsApp, Instagram, etc.).
 */
export function useCardRenderer(): CardRenderer<string> {
  const viewRef = useRef<ComponentRef<typeof View>>(null);
  const pending = useRef<Pending | null>(null);
  const nextId = useRef(0);
  const [job, setJob] = useState<Job | null>(null);

  const settle = useCallback((id: number): Pending | null => {
    const current = pending.current;
    if (!current || current.id !== id) return null;
    pending.current = null;
    clearTimeout(current.timer);
    setJob(null);
    return current;
  }, []);

  useEffect(
    () => () => {
      const current = pending.current;
      pending.current = null;
      if (current) {
        clearTimeout(current.timer);
        current.reject(new Error('unmounted'));
      }
    },
    [],
  );

  const render = useCallback(
    (card: ShareCard, lines: ShareCardLines) =>
      new Promise<string>((resolve, reject) => {
        if (pending.current) settle(pending.current.id)?.reject(new Error('superseded'));
        nextId.current += 1;
        const id = nextId.current;
        const timer = setTimeout(
          () => settle(id)?.reject(new Error('render_timeout')),
          RENDER_TIMEOUT_MS,
        );
        pending.current = { id, resolve, reject, timer };
        setJob({ id, lines, photoUrl: card.photoUrl });
      }),
    [settle],
  );

  const capture = useCallback(
    async (id: number) => {
      if (pending.current?.id !== id) return;
      try {
        const uri = await captureRef(viewRef, {
          format: 'jpg',
          quality: CARD_JPEG_QUALITY,
          width: CARD_PIXELS.width,
          height: CARD_PIXELS.height,
          result: 'tmpfile',
        });
        settle(id)?.resolve(uri);
      } catch (e) {
        settle(id)?.reject(e);
      }
    },
    [settle],
  );

  const deliver = useCallback(async (uri: string, title: string): Promise<ShareOutcome> => {
    if (!(await Sharing.isAvailableAsync())) return 'unavailable';
    await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: title });
    return 'shared';
  }, []);

  const element = job ? (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.offscreen}
    >
      <ShareCardView
        key={job.id}
        ref={viewRef}
        lines={job.lines}
        photoUrl={job.photoUrl}
        onReady={() => void capture(job.id)}
      />
    </View>
  ) : null;

  return { element, render, deliver };
}

const styles = StyleSheet.create({
  // Fora da área visível: o card só existe para a captura (a view-shot desenha a view mesmo assim).
  offscreen: { position: 'absolute', top: 0, left: -10_000 },
});
