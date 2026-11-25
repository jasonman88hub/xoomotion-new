export const metadata = {
  title: { absolute: "Lumen Kettle" },
  description:
    "A gooseneck kettle that holds 92 degrees. One dial, a quiet boil, and a spout that does not wander.",
  robots: { index: false, follow: false },
};

export default function LumenSample() {
  return (
    <main className="min-h-screen bg-[#f7f1e8] text-[#1c1915]">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <p className="font-display text-2xl">Lumen Kettle</p>
        <p className="text-sm">Pour-over, without the fuss</p>
      </header>
      <section id="hero" className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="max-w-xl font-display text-6xl leading-[0.95]">A kettle that holds 92 degrees.</h1>
        <p className="mt-5 max-w-lg text-lg">
          Lumen is a gooseneck kettle for people who actually time their pour. One dial, a quiet boil, and a spout that does not wander.
        </p>
      </section>
      <section id="features" className="bg-[#1e4c48] px-6 py-16 text-[#f4efe6]">
        <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-3">
          <div>
            <h2 className="font-display text-3xl">Hold the heat</h2>
            <p className="mt-2 text-sm text-[#d7ebe8]">Set 80 to 100. It stays there while you pour.</p>
          </div>
          <div>
            <h2 className="font-display text-3xl">A still spout</h2>
            <p className="mt-2 text-sm text-[#d7ebe8]">The stream stays narrow from the first drop to the last.</p>
          </div>
          <div>
            <h2 className="font-display text-3xl">Counter safe</h2>
            <p className="mt-2 text-sm text-[#d7ebe8]">The base clicks off when you lift the kettle.</p>
          </div>
        </div>
      </section>
      <section id="pricing" className="mx-auto max-w-5xl px-6 py-16">
        <h2 className="font-display text-4xl">$148, ships from Hong Kong.</h2>
        <p className="mt-3 max-w-lg">Matte sand or ink black. A one-year element warranty. No subscription, no app.</p>
      </section>
      <section id="cta" className="bg-[#e23d2b] px-6 py-14 text-[#fff7f4]">
        <div className="mx-auto max-w-5xl">
          <h2 className="font-display text-4xl">Order the kettle</h2>
          <p className="mt-2">hello@lumenkettle.example</p>
        </div>
      </section>
    </main>
  );
}
