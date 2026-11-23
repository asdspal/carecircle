import { useState, type ChangeEvent } from 'react';
import {
  DOCUMENT_SUMMARY_JSON_SCHEMA,
  validateExtractionJson,
  type DocType,
  type ReadingLevel
} from '@carecircle/shared-schemas';
import { buildDocumentSummaryPrompt } from '@carecircle/shared-prompts';
import { generateOnDevice, probeAvailability } from '../services/aiService';
import { executeConsentedCloudInference } from '../consent/cloudConsent';
import { countWords, extractTextFromFile, getEnvelopeWordThreshold } from '../services/documentService';
import { createRecord } from '../services/recordService';
import { appendInferenceLog } from '../store/localStore';

interface CaptureProps {
  onNavigate: (path: string) => void;
}

export function Capture({ onNavigate }: CaptureProps) {
  const [rawInput, setRawInput] = useState('');
  const [confirmedText, setConfirmedText] = useState<string | null>(null);
  const [docType, setDocType] = useState<DocType>('discharge');
  const [readingLevel, setReadingLevel] = useState<ReadingLevel>('plain');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingCloudText, setPendingCloudText] = useState<string | null>(null);
  const [pendingCloudReason, setPendingCloudReason] = useState<
    'OVER_ENVELOPE' | 'ON_DEVICE_UNAVAILABLE' | 'USER_REQUESTED'
  >('ON_DEVICE_UNAVAILABLE');

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg('Extracting text locally (no network upload)...');
    const res = await extractTextFromFile(file);
    if (!res.ok) {
      setErrorMsg(res.error.message);
      setStatusMsg(null);
      return;
    }
    setRawInput(res.data.text);
    setConfirmedText(null);
    setStatusMsg(
      `Extracted ${res.data.wordCount} words locally via ${res.data.method}. Review and confirm before running AI.`
    );
  }

  function handleConfirmText() {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setErrorMsg('Paste or import document text first.');
      return;
    }
    setErrorMsg(null);
    setConfirmedText(trimmed);
    setStatusMsg(`Text confirmed (${countWords(trimmed)} words). Ready for on-device inference.`);
  }

  async function saveStructuredRecord(
    rawJson: string,
    source: 'ON_DEVICE' | 'IN_CLOUD' | 'MANUAL',
    modelId: string,
    consentLogId: string | null,
    sourceText: string
  ) {
    const validated = validateExtractionJson(rawJson);
    const title = validated.ok
      ? validated.data.title
      : `${docType.replace('_', ' ')} (${new Date().toLocaleDateString()})`;
    const summary = validated.ok ? validated.data.summary : rawJson.slice(0, 1200);

    const recRes = await createRecord({
      circleId: null,
      docType: validated.ok ? validated.data.docType : docType,
      title,
      rawText: sourceText,
      summary,
      readingLevel,
      medications: validated.ok ? validated.data.medications : [],
      appointments: validated.ok ? validated.data.appointments : [],
      obligations: validated.ok ? validated.data.obligations : [],
      questionsToAsk: validated.ok ? validated.data.questionsToAsk : [],
      warningSigns: validated.ok ? validated.data.warningSigns : [],
      inferenceSource: source,
      cloudConsentLogId: consentLogId,
      syncState: 'local'
    });

    if (!recRes.ok) {
      setErrorMsg(recRes.error.message);
      return;
    }

    await appendInferenceLog({
      id: crypto.randomUUID(),
      recordId: recRes.data.id,
      mode: source === 'ON_DEVICE' ? 'ONLY_ON_DEVICE' : source === 'IN_CLOUD' ? 'ONLY_IN_CLOUD' : 'MANUAL',
      inferenceSource: source,
      modelId,
      consentConfirmedAt: consentLogId ? new Date().toISOString() : null,
      consentTextSent: consentLogId ? sourceText : null,
      durationMs: 0,
      createdAt: new Date().toISOString()
    });

    onNavigate(`/doc/${recRes.data.id}`);
  }

  async function handleRunOnDevice() {
    if (!confirmedText) {
      setErrorMsg('Please confirm the extracted text first (no inference runs before confirmation).');
      return;
    }
    setErrorMsg(null);
    const words = countWords(confirmedText);
    const threshold = getEnvelopeWordThreshold();
    if (words > threshold) {
      setPendingCloudReason('OVER_ENVELOPE');
      setPendingCloudText(confirmedText);
      return;
    }

    setBusy(true);
    setStatusMsg('Running ONLY_ON_DEVICE inference...');
    const avail = await probeAvailability();
    if (avail === 'unavailable') {
      setBusy(false);
      setStatusMsg(null);
      setPendingCloudReason('ON_DEVICE_UNAVAILABLE');
      setPendingCloudText(confirmedText);
      return;
    }

    const prompt = buildDocumentSummaryPrompt(confirmedText, readingLevel);
    const res = await generateOnDevice(prompt, DOCUMENT_SUMMARY_JSON_SCHEMA);
    setBusy(false);

    if (!res.ok) {
      setErrorMsg(res.error.message);
      setStatusMsg(null);
      setPendingCloudReason('ON_DEVICE_UNAVAILABLE');
      setPendingCloudText(confirmedText);
      return;
    }

    await saveStructuredRecord(res.data.text, 'ON_DEVICE', res.data.modelId, null, confirmedText);
  }

  async function handleConfirmCloud() {
    if (!pendingCloudText) return;
    const textToSend = pendingCloudText;
    setPendingCloudText(null);
    setBusy(true);
    setStatusMsg('Running consented ONLY_IN_CLOUD inference...');

    const prompt = buildDocumentSummaryPrompt(textToSend, readingLevel);
    const res = await executeConsentedCloudInference(
      {
        recordId: 'pending-capture',
        reason: pendingCloudReason,
        textToSend,
        modelId: import.meta.env.VITE_CLOUD_MODEL_ID || 'gemini-3.5-flash-lite'
      },
      true,
      prompt,
      DOCUMENT_SUMMARY_JSON_SCHEMA
    );
    setBusy(false);

    if (!res.ok) {
      setErrorMsg(`${res.error.code}: ${res.error.message}`);
      setStatusMsg(null);
      return;
    }

    await saveStructuredRecord(
      res.data.text,
      'IN_CLOUD',
      res.data.modelId,
      res.data.consentLogId,
      textToSend
    );
  }

  async function handleSaveManual() {
    const text = (confirmedText ?? rawInput).trim();
    if (!text) {
      setErrorMsg('Enter text first.');
      return;
    }
    await saveStructuredRecord(
      JSON.stringify({
        title: `${docType.replace('_', ' ')} (Manual Entry)`,
        docType,
        summary: text.slice(0, 800),
        medications: [],
        appointments: [],
        obligations: [],
        questionsToAsk: [],
        warningSigns: []
      }),
      'MANUAL',
      'manual-entry',
      null,
      text
    );
  }

  return (
    <section aria-labelledby="capture-heading">
      <div className="page-header">
        <div>
          <h1 id="capture-heading">Capture Care Document</h1>
          <p className="page-lead">
            Text is extracted locally on your device first. No AI runs until you confirm the text,
            and nothing leaves your device without an explicit per-action confirmation.
          </p>
        </div>
      </div>

      <div className="split-workspace">
        <div className="panel">
          <div className="panel-body">
            <div className="split-even">
              <div className="field-group">
                <label className="field-label" htmlFor="doc-type-select">
                  Document Type
                </label>
                <select
                  id="doc-type-select"
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as DocType)}
                >
                  <option value="discharge">Discharge Summary</option>
                  <option value="medication_list">Medication List</option>
                  <option value="visit_notes">Visit Notes</option>
                  <option value="eob">Explanation of Benefits (EOB)</option>
                  <option value="bill">Medical Bill</option>
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="reading-level-select">
                  Summary Reading Level
                </label>
                <select
                  id="reading-level-select"
                  value={readingLevel}
                  onChange={(e) => setReadingLevel(e.target.value as ReadingLevel)}
                >
                  <option value="child">Simple (Grade &lt;= 6)</option>
                  <option value="plain">Plain (Grade 7-9)</option>
                  <option value="detailed">Detailed (Grade 10+)</option>
                </select>
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Import photo, PDF, or text file (processed locally)</span>
              <div className="dropzone">
                <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  PDF text-layer extraction + WASM OCR run in-browser with zero upload.
                </span>
                <input
                  aria-label="Import photo, PDF, or text file"
                  type="file"
                  accept="image/*,application/pdf,.txt"
                  onChange={handleFileChange}
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="doc-text-area">
                Document Text (synthetic demo data only — no real PHI)
              </label>
              <textarea
                id="doc-text-area"
                rows={9}
                value={rawInput}
                onChange={(e) => {
                  setRawInput(e.target.value);
                  setConfirmedText(null);
                }}
                placeholder="Paste a discharge summary, medication list, EOB, or medical bill..."
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
              <button type="button" onClick={handleConfirmText} disabled={busy}>
                1. Confirm Extracted Text
              </button>
              <button
                type="button"
                className="primary"
                onClick={handleRunOnDevice}
                disabled={busy || !confirmedText}
              >
                2. Summarize On-Device (Private)
              </button>
              <button type="button" onClick={handleSaveManual} disabled={busy || !rawInput.trim()}>
                Save Manually (No AI)
              </button>
            </div>

            {statusMsg && (
              <p role="status" aria-live="polite" className="notice notice-info">
                {statusMsg}
              </p>
            )}
            {errorMsg && (
              <p role="alert" className="notice notice-error">
                {errorMsg}
              </p>
            )}
          </div>
        </div>

        <aside className="panel-tinted">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.0625rem' }}>Privacy Pipeline</h2>
          <ol style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '0.65rem', fontSize: '0.9375rem', color: 'var(--text-secondary)' }}>
            <li>
              <strong>Local Extraction:</strong> Photos and PDFs are read directly in your browser.
              Raw images never leave this device.
            </li>
            <li>
              <strong>Human Confirmation:</strong> You review and confirm the extracted text before
              any model sees it.
            </li>
            <li>
              <strong>On-Device Default (`ONLY_ON_DEVICE`):</strong> Summaries run locally with zero
              network requests. Cloud Gemini is used only if you confirm a per-action prompt.
            </li>
          </ol>
        </aside>
      </div>

      {pendingCloudText && (
        <dialog open className="consent-modal" aria-labelledby="cloud-consent-title">
          <h2 id="cloud-consent-title" style={{ marginTop: 0 }}>
            Explicit Cloud Consent Required (OD-1)
          </h2>
          <p>
            Reason: <strong>{pendingCloudReason}</strong>. On-device AI did not complete this
            request. Nothing has been sent yet.
          </p>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            Exact text ({pendingCloudText.length} characters) that will be sent to cloud Gemini if
            you confirm:
          </p>
          <pre className="script-box" style={{ maxHeight: '180px', overflow: 'auto' }}>
            {pendingCloudText}
          </pre>
          <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1.1rem', flexWrap: 'wrap' }}>
            <button type="button" className="primary" onClick={handleConfirmCloud}>
              Send This Text to Cloud AI
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingCloudText(null);
                setStatusMsg('Cloud upload cancelled. Document stayed on your device.');
              }}
            >
              Cancel (Keep Local)
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
