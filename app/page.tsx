import UploadForm from "@/components/UploadForm";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-4 py-16">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900">
          Mently
        </h1>
        <p className="mt-3 max-w-md text-balance text-slate-600">
          Upload a PDF or text file and your AI tutor will teach it back to you
          live — explaining out loud while it writes on the whiteboard.
        </p>
      </div>

      <UploadForm />

      <p className="text-xs text-slate-400">
        Powered by Google Gemini · single-user MVP
      </p>
    </main>
  );
}
