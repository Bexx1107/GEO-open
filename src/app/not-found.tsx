import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-[#fafafa] text-zinc-900 p-6">
      <div className="max-w-md text-center space-y-4">
        <p className="text-xs font-mono uppercase tracking-widest text-zinc-500">404</p>
        <h1 className="text-2xl font-semibold">Page not found</h1>
        <p className="text-sm text-zinc-600">The requested route does not exist in this local GEO-open workspace.</p>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
        >
          Back to Dashboard
        </Link>
        <p className="text-[11px] text-zinc-400 pt-6">GEO-open · Self-Hosted</p>
      </div>
    </main>
  );
}
