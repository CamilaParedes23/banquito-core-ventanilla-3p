// ============================================================================
// Configuración centralizada - BanQuito Ventanilla / Backoffice
// Mantiene el stack original y obtiene toda configuración desde variables VITE_.
// ============================================================================

const numberFromEnv = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const config = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',

  appName: import.meta.env.VITE_APP_NAME || 'BanQuito',
  appSubtitle: import.meta.env.VITE_APP_SUBTITLE || 'Ventanilla y Backoffice',

  mockAuthEnabled: import.meta.env.VITE_MOCK_AUTH_ENABLED === 'true',
  environment: import.meta.env.VITE_ENVIRONMENT || 'development',
  isDevelopment: import.meta.env.DEV,
  isProduction: import.meta.env.PROD,

  requestTimeoutMs: numberFromEnv(import.meta.env.VITE_REQUEST_TIMEOUT_MS, 20000),
  sessionWarningSeconds: numberFromEnv(import.meta.env.VITE_SESSION_WARNING_SECONDS, 120),
  sessionFallbackSeconds: numberFromEnv(import.meta.env.VITE_SESSION_FALLBACK_SECONDS, 3600),

  // La idempotencia real debe habilitarse únicamente cuando Core y Kong acepten
  // el encabezado y el backend garantice devolver la respuesta original.
  enableTellerIdempotency: import.meta.env.VITE_ENABLE_TELLER_IDEMPOTENCY === 'true',
  enableAccountIdempotency: import.meta.env.VITE_ENABLE_ACCOUNT_IDEMPOTENCY === 'true',
} as const;
