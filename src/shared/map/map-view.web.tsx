import { createElement, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { buildMapHtml, parseMapMessage, type MapPayload } from './map-html';
import type { MapViewProps } from './map-view';

/** Mapa no site: a mesma página MapLibre num iframe, conversa por postMessage. */
export function MapView({
  markers,
  user = null,
  selectedId = null,
  fallback,
  fitKey,
  theme,
  interactive = true,
  onSelect,
  onTap,
  style,
  accessibilityLabel,
}: MapViewProps) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const lastFit = useRef<string | null>(null);
  const latest = useRef<MapPayload | null>(null);
  const handlers = useRef({ onSelect, onTap });
  const html = useMemo(() => buildMapHtml({ theme, interactive }), [theme, interactive]);

  useEffect(() => {
    handlers.current = { onSelect, onTap };
  });

  useEffect(() => {
    const fit = lastFit.current !== fitKey;
    lastFit.current = fitKey;
    const payload: MapPayload = { markers, user, selectedId, fallback, fit };
    latest.current = payload;
    frame.current?.contentWindow?.postMessage({ fishingdexMapData: payload }, '*');
  }, [markers, user, selectedId, fallback, fitKey]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return;
      const msg = parseMapMessage(event.data);
      if (!msg) return;
      if (msg.type === 'ready' && latest.current) {
        frame.current?.contentWindow?.postMessage({ fishingdexMapData: { ...latest.current, fit: true } }, '*');
      } else if (msg.type === 'select') handlers.current.onSelect?.(msg.id);
      else if (msg.type === 'tap') handlers.current.onTap?.();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <View style={[styles.root, style]} accessibilityLabel={accessibilityLabel}>
      {createElement('iframe', {
        ref: frame,
        srcDoc: html,
        title: accessibilityLabel,
        sandbox: 'allow-scripts allow-popups',
        style: { border: 0, width: '100%', height: '100%', display: 'block' },
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden' },
});
