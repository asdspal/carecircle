import { useEffect, useState } from 'react';
import { initAppCheck, type AppCheckState } from '../services/firebase';
import {
  initializeDeviceModel,
  probeAvailability,
  type AvailabilityStatus
} from '../services/aiService';
import { getCircuitBreakerState, isCloudInferenceEnabled } from '../consent/cloudConsent';

export function Settings() {
  const [availability, setAvailability] = useState<AvailabilityStatus | 'checking'>('checking');
  const [appCheck, setAppCheck] = useState<AppCheckState | null>(null);
  const [cloudFlag, setCloudFlag] = useState<boolean | null>(null);
  const [initResult, setInitResult] = useState<string | null>(null);
  const breaker = getCircuitBreakerState();

  useEffect(() => {
    setAppCheck(initAppCheck());
    void probeAvailability().then(setAvailability);
    void isCloudInferenceEnabled().then(setCloudFlag);
  }, []);

  async function handleProbeGesture() {
    const res = await initializeDeviceModel();
    setInitResult(res.ok ? 'On-device model initialized (ONLY_ON_DEVICE)' : `Error: ${res.error.message}`);
    setAvailability(await probeAvailability());
  }

  return (
    <section className="card">
      <h1>Settings &amp; Hybrid AI Diagnostics</h1>
      <ul>
        <li>
          <strong>On-Device Availability:</strong> {availability}
        </li>
        <li>
          <strong>App Check Initialized:</strong> {String(appCheck?.initialized ?? false)} (debug:{' '}
          {String(appCheck?.debugMode ?? false)}, token configured:{' '}
          {String(appCheck?.hasDebugToken ?? false)})
        </li>
        <li>
          <strong>Remote Config (`cloud_inference_enabled`):</strong>{' '}
          {cloudFlag === null ? 'checking...' : String(cloudFlag)}
        </li>
        <li>
          <strong>Session Circuit Breaker:</strong> {breaker.open ? 'OPEN' : 'CLOSED'} (failures:{' '}
          {breaker.failures})
        </li>
      </ul>
      <button type="button" className="primary" onClick={handleProbeGesture}>
        Test On-Device Model Init (User Gesture)
      </button>
      {initResult && <p className="banner-warn">{initResult}</p>}
    </section>
  );
}
