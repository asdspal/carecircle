export type ErrorCode =
  | 'MODEL_UNAVAILABLE'
  | 'MODEL_TIMEOUT'
  | 'CLOUD_DISABLED'
  | 'CONSENT_REQUIRED'
  | 'CIRCUIT_OPEN'
  | 'SCHEMA_VALIDATION_FAILED'
  | 'APP_CHECK_FAILED'
  | 'AUTH_REQUIRED'
  | 'PERMISSION_DENIED'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'QUOTA_EXCEEDED'
  | 'STORAGE_FAILED'
  | 'UNKNOWN';

export interface AppError {
  code: ErrorCode;
  message: string;
  retryable: boolean;
  correlationId: string;
  details?: Record<string, unknown>;
}

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: AppError };

export function makeError(
  code: ErrorCode,
  message: string,
  retryable = false,
  details?: Record<string, unknown>
): AppError {
  const correlationId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const err: AppError = { code, message, retryable, correlationId };
  if (details !== undefined) {
    err.details = details;
  }
  return err;
}

export function ok<T>(data: T): ServiceResult<T> {
  return { ok: true, data };
}

export function err<T>(error: AppError): ServiceResult<T> {
  return { ok: false, error };
}
