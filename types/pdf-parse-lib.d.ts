// @types/pdf-parse only declares the package root ("pdf-parse"), but we import
// the implementation directly from the lib subpath to avoid the package's
// debug-mode file read. Re-declare that subpath here so TypeScript is happy.
declare module "pdf-parse/lib/pdf-parse.js" {
  interface PdfParseResult {
    numpages: number;
    numrender: number;
    info: unknown;
    metadata: unknown;
    version: string;
    text: string;
  }
  function pdf(dataBuffer: Buffer, options?: unknown): Promise<PdfParseResult>;
  export default pdf;
}
