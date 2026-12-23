import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-8 p-6 text-center">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">
          Quest Learning Workspace
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Adaptive 2nd-Grade Tutor
        </h1>
        <p className="text-slate-600">
          Choose your role to continue. Child devices require a paired cookie and 4-digit PIN.
        </p>
      </div>
      <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href="/play"
          className="flex min-h-16 flex-col items-center justify-center rounded-2xl bg-indigo-600 px-6 py-4 text-lg font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          Start Quest (/play)
        </Link>
        <Link
          href="/parent"
          className="flex min-h-16 flex-col items-center justify-center rounded-2xl border border-slate-300 bg-white px-6 py-4 text-lg font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50"
        >
          Parent Dashboard (/parent)
        </Link>
      </div>
    </main>
  );
}
