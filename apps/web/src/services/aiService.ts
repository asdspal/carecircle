import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  type GenerativeModel,
  type Schema
} from 'firebase/ai';
import { getFirebaseApp, initAppCheck } from './firebase';
import { err, makeError, ok, type ServiceResult } from './errors';

export type AvailabilityStatus = 'available' | 'downloadable' | 'downloading' | 'unavailable';

export interface AiGenerationOutput {
  text: string;
  inferenceSource: 'ON_DEVICE' | 'IN_CLOUD';
  modelId: string;
}

let cachedOnDeviceModel: GenerativeModel | null = null;

function getWatchdogMs(): number {
  const raw = Number(import.meta.env.VITE_ON_DEVICE_WATCHDOG_MS || '120000');
  return Number.isFinite(raw) && raw > 0 ? raw : 120000;
}

export async function probeAvailability(): Promise<AvailabilityStatus> {
  if (typeof globalThis === 'undefined') return 'unavailable';
  const lm = (globalThis as unknown as { LanguageModel?: { availability?: () => Promise<string> } }).LanguageModel;
  if (!lm || typeof lm.availability !== 'function') {
    return 'unavailable';
  }
  try {
    const state = await lm.availability();
    if (state === 'available' || state === 'readily') return 'available';
    if (state === 'downloadable' || state === 'after-download') return 'downloadable';
    if (state === 'downloading') return 'downloading';
    return 'unavailable';
  } catch {
    return 'unavailable';
  }
}

export async function initializeDeviceModel(): Promise<ServiceResult<{ ready: true }>> {
  try {
    initAppCheck();
    const ai = getAI(getFirebaseApp(), { backend: new GoogleAIBackend() });
    cachedOnDeviceModel = getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams: {
        createOptions: {
          expectedInputs: [{ type: 'text', languages: ['en'] }]
        }
      }
    });
    return ok({ ready: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to initialize on-device model';
    return err(makeError('MODEL_UNAVAILABLE', msg, true));
  }
}

export async function generateOnDevice(
  prompt: string,
  responseConstraint?: Record<string, unknown>
): Promise<ServiceResult<AiGenerationOutput>> {
  const availability = await probeAvailability();
  if (availability === 'unavailable') {
    return err(
      makeError(
        'MODEL_UNAVAILABLE',
        'On-device model is not available in this browser. You can use explicit cloud escalation or manual entry.',
        false,
        { availability }
      )
    );
  }

  if (!cachedOnDeviceModel) {
    const initRes = await initializeDeviceModel();
    if (!initRes.ok) return initRes;
  }

  const model = cachedOnDeviceModel;
  if (!model) {
    return err(makeError('MODEL_UNAVAILABLE', 'On-device model could not be initialized.', true));
  }

  const watchdogMs = getWatchdogMs();
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const ai = getAI(getFirebaseApp(), { backend: new GoogleAIBackend() });
    const activeModel = responseConstraint
      ? getGenerativeModel(ai, {
          mode: InferenceMode.ONLY_ON_DEVICE,
          onDeviceParams: {
            createOptions: {
              expectedInputs: [{ type: 'text', languages: ['en'] }]
            },
            promptOptions: {
              responseConstraint
            }
          }
        })
      : model;

    const reqPromise = activeModel.generateContent(prompt);

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error('ON_DEVICE_WATCHDOG_TIMEOUT'));
      }, watchdogMs);
    });

    const result = await Promise.race([reqPromise, timeoutPromise]);
    const source = result.response.inferenceSource;
    if (source !== InferenceSource.ON_DEVICE) {
      return err(
        makeError(
          'MODEL_UNAVAILABLE',
          `Expected ON_DEVICE inference source, received ${String(source)}`,
          false
        )
      );
    }

    return ok({
      text: result.response.text(),
      inferenceSource: 'ON_DEVICE',
      modelId: 'gemini-nano-on-device'
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg === 'ON_DEVICE_WATCHDOG_TIMEOUT') {
      return err(
        makeError(
          'MODEL_TIMEOUT',
          `On-device model timed out after ${watchdogMs}ms. You can use explicit cloud escalation or manual entry.`,
          true
        )
      );
    }
    return err(makeError('MODEL_UNAVAILABLE', msg, true));
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function generateInCloud(
  prompt: string,
  consentLogId: string,
  responseConstraint?: Record<string, unknown>
): Promise<ServiceResult<AiGenerationOutput>> {
  if (!consentLogId || consentLogId.trim().length === 0) {
    return err(
      makeError(
        'CONSENT_REQUIRED',
        'Explicit per-action user consent is required before calling cloud inference (OD-1).',
        false
      )
    );
  }

  const cloudModel = import.meta.env.VITE_CLOUD_MODEL_ID || 'gemini-3.5-flash-lite';

  try {
    initAppCheck();
    const ai = getAI(getFirebaseApp(), { backend: new GoogleAIBackend() });
    const model = getGenerativeModel(ai, {
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: {
        model: cloudModel,
        ...(responseConstraint
          ? {
              generationConfig: {
                responseMimeType: 'application/json',
                responseSchema: responseConstraint as unknown as Schema
              }
            }
          : {})
      }
    });

    const result = await model.generateContent(prompt);

    return ok({
      text: result.response.text(),
      inferenceSource: 'IN_CLOUD',
      modelId: cloudModel
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const lower = msg.toLowerCase();
    if (lower.includes('app check') || lower.includes('403')) {
      return err(makeError('APP_CHECK_FAILED', msg, false));
    }
    if (lower.includes('quota') || lower.includes('429')) {
      return err(makeError('QUOTA_EXCEEDED', msg, true));
    }
    return err(makeError('UNKNOWN', msg, true));
  }
}
