import pdfjs from "pdfjs-dist/legacy/build/pdf.js";
import pdfjsWorker from "pdfjs-dist/legacy/build/pdf.worker.js";

pdfjs.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export async function extractTextFromPDF(buffer) {
  try {
    const uint8 = new Uint8Array(buffer);

    const loadingTask = pdfjs.getDocument({ data: uint8 });
    const pdf = await loadingTask.promise;

    const pages = [];

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const text = textContent.items.map((item) => item.str).join(" ");

      pages.push({ page: i, text });
    }

    return {
      totalPages: pdf.numPages,
      pages,
    };
  } catch (err) {
    console.error("PDF PARSER ERROR:", err);
    throw err;
  }
}
