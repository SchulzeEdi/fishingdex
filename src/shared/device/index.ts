// Adaptadores do aparelho (módulos nativos). Fora de shared/lib para não entrar nos testes de
// domínio, que rodam em Node.
export { getDeviceLocation, type LocationResult } from './location';
export { confirmAction } from './confirm';
export { showAlert } from './alert';
