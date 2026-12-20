"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-6 py-24">
      <p className="text-xs tracking-[0.18em] text-secondary uppercase">XOOMOTION</p>
      <h1 className="mt-3 font-display text-5xl">Something went wrong.</h1>
      <p className="mt-4 text-muted-foreground">The page could not be shown. Try again, or go back home.</p>
      <button type="button" className="mt-6 text-primary underline" onClick={() => reset()}>
        Try again
      </button>
    </main>
  );
}
