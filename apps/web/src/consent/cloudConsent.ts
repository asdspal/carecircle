import { fetchAndActivate, getValue } from 'firebase/remote-config';
import { getFirebaseRemoteConfig } from '../services/firebase';
import { err, makeError, ok, type ServiceResult } from '../services/errors';
import { appendInferenceLog } from '../store/localStore';
import { generateInCloud, type AiGenerationOutput } from '../services/aiService';

export interface CloudConsentRequest {
  recordId: string;
  reason: 'OVER_ENVELOPE' | 'RECONCILIATION' | 'ON_DEVICE_UNAVAILABLE' | 'USER_REQUESTED';
  textToSend: string;
  modelId: string;
}

let consecutiveCloudFailures = 0;
let circuitOpen = false;
let lastActivatedCloudFlag: boolean | null = null;

export function getCircuitBreakerState(): { open: boolean; failures: number } {
  return { open: circuitOpen, failures: consecutiveCloudFailures };
}

export function resetCircuitBreakerForTest(): void {
  consecutiveCloudFailures = 0;
  circuitOpen = false;
}

export async function isCloudInferenceEnabled(): Promise<boolean> {
  const buildDefault = (import.meta.env.VITE_CLOUD_INFERENCE_ENABLED ?? 'true') !== 'false';
  try {
    const rc = getFirebaseRemoteConfig();
    await fetchAndActivate(rc);
    const val = getValue(rc, 'cloud_inference_enabled').asString();
    if (val === 'false') {
      lastActivatedCloudFlag = false;
      return false;
    }
    if (val === 'true') {
      lastActivatedCloudFlag = true;
      return true;
    }
  } catch {
    // Offline or unconfigured: use last activated or build default
  }
  return lastActivatedCloudFlag ?? buildDefault;
}

export async function executeConsentedCloudInference(
  req: CloudConsentRequest,
  userConfirmed: boolean,
  prompt: string,
  responseConstraint?: Record<string, unknown>
): Promise<ServiceResult<AiGenerationOutput & { consentLogId: string }>> {
  if (!userConfirmed) {
    return err(
      makeError(
        'CONSENT_REQUIRED',
        'Cloud inference aborted: user did not confirm the per-action consent dialog (OD-1).',
        false
      )
    );
  }

  const enabled = await isCloudInferenceEnabled();
  if (!enabled) {
    return err(
      makeError(
        'CLOUD_DISABLED',
        'Cloud inference is currently disabled by Remote Config (cloud_inference_enabled=false).',
        false
      )
    );
  }

  if (circuitOpen) {
    return err(
      makeError(
        'CIRCUIT_OPEN',
        'Cloud inference is temporarily paused for this session after 2 consecutive failures (R-033).',
        false
      )
    );
  }

  const consentLogId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `consent-${Date.now()}`;
  const confirmedAt = new Date().toISOString();

  await appendInferenceLog({
    id: consentLogId,
    recordId: req.recordId,
    mode: 'ONLY_IN_CLOUD',
    inferenceSource: 'IN_CLOUD',
    modelId: req.modelId,
    consentConfirmedAt: confirmedAt,
    consentTextSent: req.textToSend,
    durationMs: 0,
    createdAt: confirmedAt
  });

  const maxRetries = Number(import.meta.env.VITE_CLOUD_MAX_AUTO_RETRIES ?? '1');
  const threshold = Number(import.meta.env.VITE_CIRCUIT_BREAKER_FAILURES ?? '2');

  let lastErr: ServiceResult<AiGenerationOutput> | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await generateInCloud(prompt, consentLogId, responseConstraint);
    if (res.ok) {
      consecutiveCloudFailures = 0;
      return ok({ ...res.data, consentLogId });
    }
    lastErr = res;
    if (!res.error.retryable) break;
  }

  consecutiveCloudFailures += 1;
  if (consecutiveCloudFailures >= threshold) {
    circuitOpen = true;
  }

  return err(
    lastErr && !lastErr.ok
      ? lastErr.error
      : makeError('UNKNOWN', 'Cloud inference failed.', true)
  );
}
