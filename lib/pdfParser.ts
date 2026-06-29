// PDF text extraction using `pdf-parse`.
//
// We import the implementation directly from `pdf-parse/lib/pdf-parse.js`
// instead of the package root. The package root has a debug block that tries
// to read a bundled test PDF from disk when required, which throws in a
// Next.js/serverless context. The lib entrypoint avoids that.
import pdf from "pdf-parse/lib/pdf-parse.js";

/** Extract plain text from a PDF buffer. */
export async function extractPdfText(buffer: Buffer): Promise<string> {
  const data = await pdf(buffer);
  return data.text.trim();
}
