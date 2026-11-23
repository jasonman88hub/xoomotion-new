import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-6 py-24">
      <p className="text-xs tracking-[0.18em] text-secondary uppercase">XOOMOTION</p>
      <h1 className="mt-3 font-display text-5xl">That page is not here.</h1>
      <p className="mt-4 text-muted-foreground">
        The link may be old. The product lives on the English, Simplified Chinese, and Traditional Chinese pages.
      </p>
      <Link href="/en" className="mt-6 inline-block text-primary underline">
        Go to the English page
      </Link>
    </main>
  );
}
