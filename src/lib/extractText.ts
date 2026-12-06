import { createWorker } from 'tesseract.js';
import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MAX_PDF_PAGES = 10;
const MIN_TEXT_LAYER_CHARS = 20;
const OCR_RENDER_SCALE = 2;

type OcrWorker = Awaited<ReturnType<typeof createWorker>>;

// I got the code structure from Tesseract.js - README
// Link to website: https://github.com/naptha/tesseract.js
// Author name: N/A
// Link to author profile: N/A
async function withOcrWorker<T>(run: (worker: OcrWorker) => Promise<T>): Promise<T> {
    const worker = await createWorker('eng');
    try {
        return await run(worker);
    } finally {
        await worker.terminate();
    }
}

// I got the code structure from PDF.js - Examples
// Link to website: https://mozilla.github.io/pdf.js/examples/
// Author name: N/A
// Link to author profile: N/A
async function extractPdfText(file: File): Promise<string> {
    const loadingTask = getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    const pdf = await loadingTask.promise;
    const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);

    try {
        const textLayer: string[] = [];
        for (let n = 1; n <= pageCount; n++) {
            const page = await pdf.getPage(n);
            const content = await page.getTextContent();
            textLayer.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '));
        }

        const joined = textLayer.join('\n').trim();
        if (joined.length >= MIN_TEXT_LAYER_CHARS) return joined;

        return await withOcrWorker(async (worker) => {
            const scanned: string[] = [];
            for (let n = 1; n <= pageCount; n++) {
                const page = await pdf.getPage(n);
                const viewport = page.getViewport({ scale: OCR_RENDER_SCALE });
                const canvas = document.createElement('canvas');
                canvas.width = viewport.width;
                canvas.height = viewport.height;
                await page.render({ canvas, viewport }).promise;
                const { data } = await worker.recognize(canvas);
                scanned.push(data.text);
            }
            return scanned.join('\n').trim();
        });
    } finally {
        await loadingTask.destroy();
    }
}

async function extractImageText(file: File): Promise<string> {
    return withOcrWorker(async (worker) => {
        const { data } = await worker.recognize(file);
        return data.text.trim();
    });
}

export async function extractText(file: File): Promise<string | null> {
    try {
        if (file.type === 'application/pdf') return (await extractPdfText(file)) || null;
        if (file.type.startsWith('image/')) return (await extractImageText(file)) || null;
        if (file.type.startsWith('text/')) return (await file.text()).trim() || null;
        return null;
    } catch {
        return null;
    }
}
