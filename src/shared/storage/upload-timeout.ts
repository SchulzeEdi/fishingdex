/**
 * App (Android/iOS): prazo para preparar e enviar uma foto. A foto do seletor tem 1,5–3,5 MB e o
 * sinal na beira do rio é fraco: 3,5 MB a ~100 kbit/s levam ~280 s. Com 90 s (o prazo do site), um
 * envio lento mas válido era derrubado. No site vale upload-timeout.web.ts.
 */
export const UPLOAD_TIMEOUT_MS = 300_000;
