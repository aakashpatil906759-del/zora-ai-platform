import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth/guards";
import { extractResumeText, ResumePageLimitError } from "@/lib/resume-text";

export const runtime = "nodejs";
const maxBytes = 10 * 1024 * 1024;

export async function POST(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (profile.role !== "candidate") return NextResponse.json({ error: "Candidate access required." }, { status: 403 });
  const size = Number(request.headers.get("content-length") ?? 0);
  if (size > maxBytes + 65536) return NextResponse.json({ error: "File must be 10 MB or smaller." }, { status: 413 });
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0 || file.size > maxBytes) {
      return NextResponse.json({ error: "Choose a PDF, DOC or DOCX file up to 10 MB." }, { status: 400 });
    }
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension !== "pdf" && extension !== "doc" && extension !== "docx") {
      return NextResponse.json({ error: "Choose a PDF, DOC or DOCX file." }, { status: 400 });
    }
    const text = await extractResumeText(Buffer.from(await file.arrayBuffer()), extension);
    if (text.length < 30) return NextResponse.json({ error: "No usable text was found. For scanned or image resumes, paste the text instead." }, { status: 422 });
    if (text.length > 12000) return NextResponse.json({ error: "Extracted text exceeds 12,000 characters. Paste the sections you want to review instead." }, { status: 422 });
    return NextResponse.json({ text }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ResumePageLimitError) return NextResponse.json({ error: "Use a resume with 30 pages or fewer." }, { status: 400 });
    return NextResponse.json({ error: "This file could not be read. Check that it is not encrypted, or paste the resume text instead." }, { status: 422 });
  }
}
