// Mapa (ADR-0009). Fora de shared/ui para o WebView não entrar nos testes de domínio (Node).
export { MapView, type MapViewProps } from './map-view';
export {
  buildMapHtml,
  countryView,
  parseMapMessage,
  setDataScript,
  type LatLng,
  type MapMarker,
  type MapMessage,
  type MapPayload,
  type MapTheme,
} from './map-html';
