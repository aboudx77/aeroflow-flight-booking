import Link from 'next/link';
import { Plane, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#F4F3EF] text-[#0F1A2E] flex items-center justify-center p-6">
      <div className="ae-card max-w-lg w-full p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-xl bg-[#0F1A2E] text-white flex items-center justify-center mx-auto">
          <Plane className="w-5 h-5 -rotate-45" />
        </div>

        <div className="space-y-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-widest text-[#E84D22]">
            404 • Route Not Found
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1A2E]">
            Flight or page unavailable
          </h1>
          <p className="text-sm text-[#4B5565] leading-relaxed">
            The flight identifier or route you requested could not be found in our active schedule.
          </p>
        </div>

        <div className="pt-2">
          <Link href="/" className="ae-btn-primary gap-2 text-sm px-6 py-3">
            <ArrowLeft className="w-4 h-4" />
            <span>Return to flight search</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
