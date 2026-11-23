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
    setInitResult(
      res.ok ? 'On-device model initialized (ONLY_ON_DEVICE)' : `Error: ${res.error.message}`
    );
    setAvailability(await probeAvailability());
  }

  return (
    <section>
      <div className="page-header">
        <div>
          <h1>Hybrid AI &amp; System Diagnostics</h1>
          <p className="page-lead">
            Live runtime inspection for Chrome Gemini Nano availability, Firebase App Check debug
            attestation, Remote Config kill switch, and the session circuit breaker.
          </p>
        </div>
        <button type="button" className="primary" onClick={handleProbeGesture}>
          Test On-Device Model Init (User Gesture)
        </button>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Runtime Gate Status</h2>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Subsystem</th>
              <th>State</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>On-Device Availability</strong>
              </td>
              <td>
                <span className={availability === 'available' ? 'badge badge-ondevice' : 'badge badge-manual'}>
                  {availability}
                </span>
              </td>
              <td>Chrome Prompt API (`ONLY_ON_DEVICE`)</td>
            </tr>
            <tr>
              <td>
                <strong>App Check Initialized</strong>
              </td>
              <td>
                <span className={appCheck?.initialized ? 'badge badge-ondevice' : 'badge badge-manual'}>
                  {String(appCheck?.initialized ?? false)}
                </span>
              </td>
              <td>
                Debug mode: {String(appCheck?.debugMode ?? false)} · Token configured:{' '}
                {String(appCheck?.hasDebugToken ?? false)}
              </td>
            </tr>
            <tr>
              <td>
                <strong>Remote Config (`cloud_inference_enabled`)</strong>
              </td>
              <td>
                <span className={cloudFlag ? 'badge badge-incloud' : 'badge badge-manual'}>
                  {cloudFlag === null ? 'checking...' : String(cloudFlag)}
                </span>
              </td>
              <td>Global kill switch for `ONLY_IN_CLOUD` calls</td>
            </tr>
            <tr>
              <td>
                <strong>Session Circuit Breaker</strong>
              </td>
              <td>
                <span className={breaker.open ? 'badge badge-danger' : 'badge badge-ondevice'}>
                  {breaker.open ? 'OPEN' : 'CLOSED'}
                </span>
              </td>
              <td className="tabular">Consecutive failures: {breaker.failures} / 2</td>
            </tr>
          </tbody>
        </table>
      </div>

      {initResult && <p className="notice notice-info">{initResult}</p>}
    </section>
  );
}
