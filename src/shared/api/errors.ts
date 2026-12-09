/**
 * Códigos de erro que o app sabe explicar. As regras do banco (triggers/RPC) levantam
 * exatamente estas chaves; o Supabase Auth tem as dele.
 */
export type AppErrorCode =
  | 'size_exceeds_max'
  | 'weight_exceeds_max'
  | 'invalid_size'
  | 'invalid_weight'
  | 'species_not_found'
  /** Cota mensal antiga do Free: só um banco anterior à release da Fase A (T-16) ainda levanta. */
  | 'free_limit_reached'
  /** Anti-spam: 20 capturas nas últimas 24 h, Free ou Pro (RNF-1, T-13). */
  | 'daily_limit_reached'
  | 'pro_required'
  | 'invalid_credentials'
  | 'email_taken'
  | 'weak_password'
  | 'invalid_email'
  | 'rate_limited'
  | 'not_authenticated'
  | 'banned'
  | 'invalid_code'
  | 'same_password'
  | 'photo_too_large'
  | 'photo_unsupported'
  /** O servidor não respondeu no prazo ao gravar: a captura pode ter sido salva (BUG-001). */
  | 'save_timeout'
  | 'network'
  | 'unknown';

const KNOWN: readonly AppErrorCode[] = [
  'size_exceeds_max',
  'weight_exceeds_max',
  'invalid_size',
  'invalid_weight',
  'species_not_found',
  'free_limit_reached',
  'daily_limit_reached',
  'pro_required',
  'not_authenticated',
  'banned',
];

export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'AppError';
  }
}

interface ErrorLike {
  message?: unknown;
  code?: unknown;
  status?: unknown;
  statusCode?: unknown;
  name?: unknown;
}

/** Traduz erro do Supabase (PostgREST, Auth, Storage) ou de rede para um código do app. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const e = (error ?? {}) as ErrorLike;
  const message = typeof e.message === 'string' ? e.message : '';
  const code = typeof e.code === 'string' ? e.code : '';

  const known = KNOWN.find((k) => message === k || message.includes(k));
  if (known) return new AppError(known, message);

  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) {
    return new AppError('invalid_credentials', message);
  }
  if (
    code === 'user_already_exists' ||
    code === 'email_exists' ||
    /already registered/i.test(message)
  ) {
    return new AppError('email_taken', message);
  }
  if (
    code === 'otp_expired' ||
    /token has expired or is invalid|otp.*(expired|invalid)/i.test(message)
  ) {
    return new AppError('invalid_code', message);
  }
  if (code === 'same_password' || /should be different from the old/i.test(message)) {
    return new AppError('same_password', message);
  }
  if (code === 'weak_password' || /password should be/i.test(message)) {
    return new AppError('weak_password', message);
  }
  if (code === 'email_address_invalid' || /invalid.*email|email.*invalid/i.test(message)) {
    return new AppError('invalid_email', message);
  }
  if (
    code === 'over_request_rate_limit' ||
    code === 'over_email_send_rate_limit' ||
    e.status === 429
  ) {
    return new AppError('rate_limited', message);
  }
  // Storage: arquivo acima do file_size_limit do bucket (413) ou tipo fora de allowed_mime_types.
  const statusCode = String(e.statusCode ?? e.status ?? '');
  if (
    statusCode === '413' ||
    /exceeded the maximum allowed size|payload too large/i.test(message)
  ) {
    return new AppError('photo_too_large', message);
  }
  if (statusCode === '415' || /mime type .* is not supported|invalid_mime_type/i.test(message)) {
    return new AppError('photo_unsupported', message);
  }
  if (/network request failed|failed to fetch|fetch failed|network/i.test(message)) {
    return new AppError('network', message);
  }
  return new AppError('unknown', message);
}
