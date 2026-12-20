export class ResumePageLimitError extends Error {}

export async function extractResumeText(bytes: Buffer, extension: "pdf" | "doc" | "docx") {
  let text: string;
  if (extension === "pdf") {
    const { getDocumentProxy, extractText } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(bytes), { maxImageSize: 16777216 });
    try {
      if (pdf.numPages > 30) throw new ResumePageLimitError();
      text = (await extractText(pdf, { mergePages: true })).text;
    } finally { await pdf.loadingTask.destroy(); }
  } else {
    const { default: WordExtractor } = await import("word-extractor");
    const doc = await new WordExtractor().extract(bytes);
    text = [doc.getHeaders(), doc.getBody(), doc.getFooters()].filter(Boolean).join("\n");
  }
  return text.replace(/\r\n?/g, "\n").replace(/\u0000/g, "").trim();
}
