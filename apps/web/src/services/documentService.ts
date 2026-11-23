import { err, makeError, ok, type ServiceResult } from './errors';

export interface ExtractedDocumentText {
  text: string;
  wordCount: number;
  method: 'paste' | 'text_file' | 'pdf_text_layer' | 'ocr_image' | 'ocr_scanned_pdf';
  fitsOnDeviceEnvelope: boolean;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function getEnvelopeWordThreshold(): number {
  const n = Number(import.meta.env.VITE_ENVELOPE_WORD_THRESHOLD || '3000');
  return Number.isFinite(n) && n > 0 ? n : 3000;
}

export async function extractTextFromFile(file: File): Promise<ServiceResult<ExtractedDocumentText>> {
  try {
    const threshold = getEnvelopeWordThreshold();

    if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
      const text = await file.text();
      const wordCount = countWords(text);
      return ok({
        text,
        wordCount,
        method: 'text_file',
        fitsOnDeviceEnvelope: wordCount <= threshold
      });
    }

    if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
      const pdfjs = await import('pdfjs-dist');
      const data = new Uint8Array(await file.arrayBuffer());
      const doc = await pdfjs.getDocument({ data, disableWorker: true } as unknown as { data: Uint8Array }).promise;
      const pages: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .trim();
        if (pageText) pages.push(pageText);
      }
      const joined = pages.join('\n\n').trim();
      if (joined.length >= 20) {
        const wordCount = countWords(joined);
        return ok({
          text: joined,
          wordCount,
          method: 'pdf_text_layer',
          fitsOnDeviceEnvelope: wordCount <= threshold
        });
      }
      return err(
        makeError(
          'SCHEMA_VALIDATION_FAILED',
          'This PDF appears to be scanned (no text layer). Please upload an image/screenshot or paste the text.',
          false
        )
      );
    }

    if (file.type.startsWith('image/')) {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng');
      try {
        const {
          data: { text }
        } = await worker.recognize(file);
        const cleaned = text.trim();
        const wordCount = countWords(cleaned);
        return ok({
          text: cleaned,
          wordCount,
          method: 'ocr_image',
          fitsOnDeviceEnvelope: wordCount <= threshold
        });
      } finally {
        await worker.terminate();
      }
    }

    return err(
      makeError('SCHEMA_VALIDATION_FAILED', `Unsupported file type: ${file.type || file.name}`, false)
    );
  } catch (e) {
    return err(
      makeError('UNKNOWN', e instanceof Error ? e.message : 'Failed to extract document text', false)
    );
  }
}
