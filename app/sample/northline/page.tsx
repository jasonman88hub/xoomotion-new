export const metadata = {
  title: { absolute: "Northline" },
  description: "A monitor light for long sessions.",
  robots: { index: false, follow: false },
};

export default function NorthlinePage() {
  return (
    <main className="bg-[#f5f8ff] text-[#0f172a]">
      <section id="hero" className="grid min-h-screen grid-cols-2 items-center gap-12 bg-[radial-gradient(circle_at_80%_20%,#dbeafe,transparent_45%)] px-16 pb-32">
        <div>
          <p className="text-sm font-semibold tracking-[0.22em] text-[#2563EB] uppercase">Northline</p>
          <h1 className="mt-4 text-7xl leading-[0.95] font-semibold tracking-tight">
            A light that follows your work.
          </h1>
          <p className="mt-6 max-w-xl text-2xl text-slate-600">
            Clip it to the monitor. It stays at 4000K and gets out of the camera frame.
          </p>
        </div>
        <div className="rounded-[36px] bg-[#0b1220] p-10 text-white shadow-[0_30px_80px_rgba(37,99,235,0.25)]">
          <p className="text-sm tracking-[0.2em] text-[#67e8f9] uppercase">Locked beam</p>
          <p className="mt-6 text-8xl font-semibold">4000K</p>
          <p className="mt-4 text-2xl text-slate-300">No app. No glare. One USB-C cable.</p>
        </div>
      </section>
      <section id="follow" className="flex min-h-screen flex-col justify-center bg-[#0b1220] px-16 pb-32 text-white">
        <p className="text-sm font-semibold tracking-[0.22em] text-[#67e8f9] uppercase">The beam</p>
        <h2 className="mt-4 max-w-3xl text-6xl leading-tight font-semibold">It follows you.</h2>
        <div className="mt-10 grid max-w-5xl grid-cols-3 gap-6">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <p className="text-3xl font-semibold">4000K</p>
            <p className="mt-2 text-slate-300">Fixed warmth. No app.</p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <p className="text-3xl font-semibold">No glare</p>
            <p className="mt-2 text-slate-300">The beam stops at the desk.</p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <p className="text-3xl font-semibold">USB-C</p>
            <p className="mt-2 text-slate-300">One cable from the monitor.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
