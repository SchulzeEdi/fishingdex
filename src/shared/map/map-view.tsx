import { useEffect, useMemo, useRef, type ComponentProps, type ComponentType, type Ref } from 'react';
import { Linking, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView as RNWebView, type WebViewMessageEvent } from 'react-native-webview';

import {
  buildMapHtml,
  parseMapMessage,
  setDataScript,
  type LatLng,
  type MapMarker,
  type MapPayload,
  type MapTheme,
} from './map-html';

export interface MapViewProps {
  markers: MapMarker[];
  user?: LatLng | null;
  selectedId?: string | null;
  /** Centro sem pinos nem posição. */
  fallback: LatLng & { zoom: number };
  /** Quando muda, o mapa reenquadra nos pinos (selecionar um pino não muda). */
  fitKey: string;
  theme: MapTheme;
  interactive?: boolean;
  onSelect?: (id: string | null) => void;
  /** Mapa fixo: toque em qualquer lugar. */
  onTap?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel: string;
}

const BASE_URL = 'https://fishingdex.app/';

/** O WebView aceita ref (comandos nativos), mas os tipos da v14 não declaram. */
interface WebViewHandle {
  injectJavaScript: (script: string) => void;
}
const WebView = RNWebView as unknown as ComponentType<ComponentProps<typeof RNWebView> & { ref?: Ref<WebViewHandle> }>;

/** Mapa no app (Android): página MapLibre num WebView; links (atribuição) abrem fora. */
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
  const ref = useRef<WebViewHandle>(null);
  const ready = useRef(false);
  const lastFit = useRef<string | null>(null);
  const latest = useRef<MapPayload | null>(null);
  const html = useMemo(() => buildMapHtml({ theme, interactive }), [theme, interactive]);

  useEffect(() => {
    const fit = lastFit.current !== fitKey;
    lastFit.current = fitKey;
    const payload: MapPayload = { markers, user, selectedId, fallback, fit };
    latest.current = payload;
    if (ready.current) ref.current?.injectJavaScript(setDataScript(payload));
  }, [markers, user, selectedId, fallback, fitKey]);

  const onMessage = (event: WebViewMessageEvent) => {
    const msg = parseMapMessage(event.nativeEvent.data);
    if (!msg) return;
    if (msg.type === 'ready') {
      ready.current = true;
      if (latest.current) ref.current?.injectJavaScript(setDataScript({ ...latest.current, fit: true }));
    } else if (msg.type === 'select') {
      onSelect?.(msg.id);
    } else if (msg.type === 'tap') {
      onTap?.();
    }
  };

  return (
    <View style={[styles.root, style]} accessible={!interactive} accessibilityLabel={accessibilityLabel}>
      <WebView
        ref={ref}
        source={{ html, baseUrl: BASE_URL }}
        originWhitelist={['*']}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        scrollEnabled={false}
        overScrollMode="never"
        onShouldStartLoadWithRequest={(req) => {
          if (req.url === 'about:blank' || req.url.startsWith(BASE_URL)) return true;
          Linking.openURL(req.url).catch(() => undefined);
          return false;
        }}
        style={styles.web}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden' },
  web: { flex: 1, backgroundColor: 'transparent' },
});
