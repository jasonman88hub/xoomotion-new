export const metadata = {
  title: { absolute: "KIN" },
  description: "A running log that stays out of the way.",
  robots: { index: false, follow: false },
};

export default function KinPage() {
  return (
    <main className="bg-[#07111f] text-white">
      <section id="hero" className="flex min-h-screen flex-col justify-between px-14 pt-24 pb-56">
        <p className="text-sm font-semibold tracking-[0.24em] text-[#67e8f9] uppercase">KIN</p>
        <div>
          <h1 className="max-w-xl text-8xl leading-[0.92] font-semibold">
            Run without the noise.
          </h1>
          <p className="mt-8 max-w-md text-3xl text-slate-300">
            A log for the miles. No feed. No badges shouting at you.
          </p>
        </div>
        <p className="text-6xl font-semibold text-[#67e8f9]">5 runs · 0 noise</p>
      </section>
      <section id="week" className="flex min-h-screen flex-col justify-center bg-[#020617] px-12 pb-48">
        <p className="text-sm font-semibold tracking-[0.24em] text-[#38bdf8] uppercase">This week</p>
        <h2 className="mt-6 text-6xl leading-tight font-semibold">The week, in one glance.</h2>
        <p className="mt-10 font-display text-8xl font-semibold text-[#67e8f9]">42.6 km</p>
        <p className="mt-4 text-xl text-slate-400">Five runs. One rest day. Nothing else on the screen.</p>
      </section>
    </main>
  );
}
