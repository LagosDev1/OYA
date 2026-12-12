"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { motion, useScroll, useTransform, useSpring } from "motion/react";
import { naira, type FoodModel, type VendorDTO } from "@oya/shared";
import { useApi } from "@/lib/hooks";
import { useSocketEvent } from "@/lib/socket";
import { Food3D } from "../Food3D";
import { Magnetic, Reveal, Tilt } from "../Motion";
import { Logo } from "../Logo";

const HOT: { name: string; kitchen: string; price: number; model: FoodModel; color: string; bg: string }[] = [
  { name: "Party Jollof", kitchen: "Mama Tunde's", price: 3500, model: "rice", color: "#D9480F", bg: "#FDE7D3" },
  { name: "Beef Suya", kitchen: "Mallam Musa", price: 2000, model: "skewer", color: "#92400E", bg: "#F6E3CF" },
  { name: "Amala + Abula", kitchen: "Iya Basira", price: 2500, model: "soup", color: "#4D7C0F", bg: "#E5EEDB" },
  { name: "Chapman", kitchen: "Mama Tunde's", price: 1200, model: "drink", color: "#B91C1C", bg: "#FBE1E1" },
  { name: "Meat Pie", kitchen: "Crunchy Corner", price: 700, model: "pastry", color: "#D97706", bg: "#FDF0D5" },
  { name: "Gizdodo", kitchen: "Dodo Republic", price: 3000, model: "plantain", color: "#F59E0B", bg: "#FEF3C7" },
  { name: "Beef Burger", kitchen: "Crunchy Corner", price: 3800, model: "burger", color: "#92400E", bg: "#F3E8DA" },
];

export function Home() {
  return (
    <main className="overflow-x-clip">
      <Hero />
      <Marquee />
      <HotPlates />
      <Kitchens />
      <HowItWorks />
      <JoinUs />
      <Footer />
    </main>
  );
}

function Hero() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 220]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.75]);
  const rotate = useTransform(scrollYProgress, [0, 1], [0, -25]);
  const blobY = useTransform(scrollYProgress, [0, 1], [0, -160]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const words = "Whatever you need, we go bring am.".split(" ");

  return (
    <section ref={ref} className="grain relative flex min-h-[100svh] items-center overflow-hidden bg-cream pt-24">
      <motion.div style={{ y: blobY }} className="absolute -right-40 -top-40 size-[42rem] rounded-full bg-marigold/25 blur-3xl" />
      <motion.div style={{ y: blobY }} className="absolute -bottom-52 -left-40 size-[36rem] rounded-full bg-forest/15 blur-3xl" />
      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-6 px-4 sm:px-6 lg:grid-cols-2">
        <motion.div style={{ y: textY, opacity }}>
          <motion.span
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="chip bg-forest text-cream"
          >
            <span className="size-1.5 rounded-full bg-marigold" /> Now delivering in your town
          </motion.span>
          <h1 className="mt-5 font-display text-[clamp(2.8rem,7vw,5.6rem)] font-semibold leading-[0.95] tracking-tight text-forest">
            {words.map((w, i) => (
              <span key={i} className="inline-block overflow-hidden pb-2 align-bottom">
                <motion.span
                  className={`inline-block ${w.startsWith("bring") || w === "am." ? "italic text-marigold-600" : ""}`}
                  initial={{ y: "110%" }}
                  animate={{ y: 0 }}
                  transition={{ delay: 0.15 + i * 0.07, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                >
                  {w}&nbsp;
                </motion.span>
              </span>
            ))}
          </h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
            className="mt-5 max-w-lg text-lg text-stone-600"
          >
            Hot food from the best local kitchens — amala spots, suya joints, mama puts — delivered by riders who know every
            street. Pay cash or online.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }} className="mt-8 flex flex-wrap gap-3">
            <Magnetic>
              <a href="#kitchens" className="btn-primary !px-7 !py-4 text-base">
                Order food now →
              </a>
            </Magnetic>
            <Magnetic>
              <a href="#how" className="btn-ghost !px-7 !py-4 text-base">
                How it works
              </a>
            </Magnetic>
          </motion.div>
          <div className="mt-10 flex gap-8 text-sm">
            {[
              ["25 min", "average delivery"],
              ["₦0", "to sign up"],
              ["Cash", "on delivery"],
            ].map(([a, b]) => (
              <div key={a}>
                <p className="font-display text-2xl font-semibold text-forest">{a}</p>
                <p className="text-stone-500">{b}</p>
              </div>
            ))}
          </div>
        </motion.div>
        <motion.div style={{ y, scale, rotate }} className="relative aspect-square w-full">
          <div className="absolute inset-[12%] rounded-full bg-gradient-to-br from-marigold to-marigold-600 shadow-[0_40px_120px_-20px_rgba(217,119,6,0.55)]" />
          <Food3D kind="rice" color="#D9480F" className="absolute inset-0" spin={0.3} zoom={1.05} />
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 1.2, type: "spring" }}
            className="card absolute bottom-[8%] left-0 flex items-center gap-3 px-4 py-3"
          >
            <span className="grid size-10 place-items-center rounded-full bg-forest text-lg">🛵</span>
            <div>
              <p className="text-sm font-semibold">Kunle is on the way</p>
              <p className="text-xs text-stone-500">Arriving in 6 min</p>
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 1.4, type: "spring" }}
            className="card absolute right-0 top-[10%] px-4 py-3"
          >
            <p className="text-xs text-stone-500">Party Jollof + Chicken</p>
            <p className="font-display text-xl font-semibold text-forest">{naira(3500)}</p>
          </motion.div>
        </motion.div>
      </div>
      <motion.div
        animate={{ y: [0, 8, 0] }}
        transition={{ repeat: Infinity, duration: 2 }}
        className="absolute bottom-6 left-1/2 -translate-x-1/2 text-xs font-semibold uppercase tracking-widest text-forest/60"
      >
        Scroll ↓
      </motion.div>
    </section>
  );
}

function Marquee() {
  const items = ["Jollof", "Amala", "Suya", "Pounded yam", "Puff-puff", "Dodo", "Chapman", "Egusi", "Meat pie", "Zobo", "Kilishi", "Ofada"];
  return (
    <div className="relative -rotate-1 overflow-hidden bg-forest py-5 text-cream">
      <div className="flex w-max animate-marquee gap-10 whitespace-nowrap font-display text-3xl italic">
        {[...items, ...items].map((t, i) => (
          <span key={i} className="flex items-center gap-10">
            {t} <span className="text-marigold not-italic">✺</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Vertical scroll drives a horizontal track — the section pins while you scroll through it. */
function HotPlates() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const x = useSpring(useTransform(scrollYProgress, [0, 1], ["0%", "-72%"]), { stiffness: 120, damping: 30 });
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  return (
    <section ref={ref} className="relative h-[320vh] bg-sand">
      <div className="sticky top-0 flex h-[100svh] flex-col justify-center overflow-hidden">
        <div className="mx-auto mb-8 flex w-full max-w-7xl items-end justify-between px-4 sm:px-6">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-marigold-600">Trending today</p>
            <h2 className="font-display text-4xl font-semibold text-forest sm:text-6xl">Hot plates in town</h2>
          </div>
          <div className="hidden h-1.5 w-48 overflow-hidden rounded-full bg-forest/10 sm:block">
            <motion.div style={{ width: bar }} className="h-full bg-forest" />
          </div>
        </div>
        <motion.div style={{ x }} className="flex gap-6 pl-4 sm:pl-[max(1.5rem,calc((100vw-80rem)/2+1.5rem))]">
          {HOT.map((p, i) => (
            <Tilt key={p.name} className="w-[78vw] shrink-0 sm:w-[420px]">
              <div className="relative overflow-hidden rounded-[2rem] p-6" style={{ background: p.bg }}>
                <span className="font-display text-7xl font-bold text-black/5">0{i + 1}</span>
                <Food3D kind={p.model} color={p.color} className="-mt-10 h-72 w-full" spin={0.5} />
                <div className="mt-2 flex items-end justify-between">
                  <div>
                    <p className="font-display text-2xl font-semibold text-forest">{p.name}</p>
                    <p className="text-sm text-stone-600">{p.kitchen}</p>
                  </div>
                  <p className="rounded-full bg-white px-4 py-2 font-bold text-forest shadow">{naira(p.price)}</p>
                </div>
              </div>
            </Tilt>
          ))}
        </motion.div>
        <p className="mt-6 text-center text-sm text-stone-500 sm:hidden">Keep scrolling →</p>
      </div>
    </section>
  );
}

function Kitchens() {
  const { data, setData, loading, error } = useApi<VendorDTO[]>("/vendors");
  const [q, setQ] = useState("");
  const [cuisine, setCuisine] = useState("All");
  useSocketEvent(undefined, "vendor:updated", (v) =>
    setData((list) => list?.map((x) => (x.id === v.id ? v : x)) ?? null),
    (s) => data?.forEach((v) => s.emit("menu:watch", v.id)),
  );
  const cuisines = useMemo(() => ["All", ...new Set((data ?? []).map((v) => v.cuisine))], [data]);
  const list = (data ?? []).filter(
    (v) =>
      (cuisine === "All" || v.cuisine === cuisine) &&
      (v.name + v.cuisine + v.area + v.tagline).toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <section id="kitchens" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-24 sm:px-6">
      <Reveal>
        <p className="text-sm font-semibold uppercase tracking-widest text-marigold-600">Local kitchens</p>
        <h2 className="font-display text-4xl font-semibold text-forest sm:text-6xl">Who&apos;s cooking near you</h2>
      </Reveal>
      <Reveal delay={0.1} className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <input className="input sm:max-w-sm" placeholder="Search amala, suya, jollof…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex gap-2 overflow-x-auto pb-1">
          {cuisines.map((c) => (
            <button
              key={c}
              onClick={() => setCuisine(c)}
              className={`relative shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${cuisine === c ? "text-cream" : "text-forest hover:bg-forest/5"}`}
            >
              {cuisine === c && <motion.span layoutId="cuisine" className="absolute inset-0 rounded-full bg-forest" />}
              <span className="relative">{c}</span>
            </button>
          ))}
        </div>
      </Reveal>
      {error && <p className="mt-8 rounded-2xl bg-red-50 p-4 text-red-700">{error}</p>}
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {loading && [...Array(6)].map((_, i) => <div key={i} className="h-96 animate-pulse rounded-[2rem] bg-sand" />)}
        {list.map((v, i) => (
          <Reveal key={v.id} delay={(i % 3) * 0.08}>
            <Tilt max={6}>
              <Link href={`/k/${v.slug}`} className={`group block overflow-hidden rounded-[2rem] bg-white ring-1 ring-black/5 transition hover:shadow-2xl ${!v.isOpen ? "opacity-70 grayscale-[0.4]" : ""}`}>
                <div className="relative h-56" style={{ background: `linear-gradient(135deg, ${v.color}, ${v.color}cc)` }}>
                  <Food3D kind={v.heroModel} color={v.color === "#7C2D12" ? "#4D7C0F" : "#F59E0B"} className="absolute inset-0" spin={0.4} float={false} />
                  <span className={`chip absolute left-4 top-4 ${v.isOpen ? "bg-white text-forest" : "bg-black/60 text-white"}`}>
                    <span className={`size-1.5 rounded-full ${v.isOpen ? "bg-green-500" : "bg-stone-400"}`} />
                    {v.isOpen ? "Open now" : "Closed"}
                  </span>
                  <span className="chip absolute right-4 top-4 bg-white/90 text-forest">★ {v.rating.toFixed(1)}</span>
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-2xl font-semibold text-forest">{v.name}</h3>
                    <span className="mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-sand transition group-hover:translate-x-1 group-hover:bg-marigold">→</span>
                  </div>
                  <p className="text-sm text-stone-600">{v.tagline}</p>
                  <div className="mt-4 flex flex-wrap gap-2 text-xs text-stone-600">
                    <span className="chip bg-sand">{v.cuisine}</span>
                    <span className="chip bg-sand">📍 {v.area}</span>
                    <span className="chip bg-sand">⏱ {v.prepMinutes + 10}–{v.prepMinutes + 25} min</span>
                    <span className="chip bg-sand">🛵 {naira(v.deliveryFee)}</span>
                  </div>
                </div>
              </Link>
            </Tilt>
          </Reveal>
        ))}
      </div>
      {!loading && !list.length && !error && <p className="mt-10 text-center text-stone-500">No kitchen matches “{q}”. Try another dish.</p>}
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { t: "Pick a kitchen", d: "Browse local spots, see what's left today in real time — no more 'it has finished'.", e: "🍛", bg: "bg-marigold-100" },
    { t: "Pay your way", d: "Cash on delivery, card, bank transfer or USSD. Your choice.", e: "💵", bg: "bg-forest-100" },
    { t: "Track it live", d: "Watch your order move from the pot to your door, step by step.", e: "🛵", bg: "bg-sand" },
  ];
  return (
    <section id="how" className="bg-forest py-24 text-cream">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal>
          <h2 className="font-display text-4xl font-semibold sm:text-6xl">
            Three taps. <span className="italic text-marigold">Food dey come.</span>
          </h2>
        </Reveal>
        <div className="mt-14 space-y-6">
          {steps.map((s, i) => (
            <div key={s.t} className="sticky" style={{ top: `${96 + i * 28}px` }}>
              <Reveal>
                <div className={`flex flex-col gap-6 rounded-[2rem] p-8 text-forest shadow-2xl sm:flex-row sm:items-center sm:p-12 ${s.bg}`}>
                  <span className="font-display text-8xl font-bold text-forest/15">0{i + 1}</span>
                  <div className="flex-1">
                    <h3 className="font-display text-3xl font-semibold sm:text-4xl">{s.t}</h3>
                    <p className="mt-2 max-w-xl text-lg text-stone-700">{s.d}</p>
                  </div>
                  <span className="text-7xl">{s.e}</span>
                </div>
              </Reveal>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function JoinUs() {
  return (
    <section className="mx-auto grid max-w-7xl gap-6 px-4 py-24 sm:px-6 md:grid-cols-2">
      {[
        { h: "Cook with Oya", p: "Get orders from across town. Update your menu and portions from your phone.", href: "/vendor", cta: "Open kitchen app", tone: "bg-marigold text-forest-900" },
        { h: "Ride with Oya", p: "Go online when you want. Get paid per delivery, every day.", href: "/rider", cta: "Open rider app", tone: "bg-forest-900 text-cream" },
      ].map((c, i) => (
        <Reveal key={c.h} delay={i * 0.1}>
          <Tilt max={5}>
            <div className={`rounded-[2rem] p-10 ${c.tone}`}>
              <h3 className="font-display text-4xl font-semibold">{c.h}</h3>
              <p className="mt-3 max-w-sm text-lg opacity-80">{c.p}</p>
              <Link href={c.href} className="btn mt-8 bg-white !px-6 text-forest hover:bg-cream">
                {c.cta} →
              </Link>
            </div>
          </Tilt>
        </Reveal>
      ))}
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-forest-900 py-12 text-cream/70">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:flex-row sm:px-6">
        <Logo light />
        <div className="flex gap-6 text-sm">
          <Link href="/vendor">Vendors</Link>
          <Link href="/rider">Riders</Link>
          <Link href="/admin">Admin</Link>
        </div>
        <p className="text-sm">© {new Date().getFullYear()} Oya. Whatever you need, we go bring am.</p>
      </div>
    </footer>
  );
}
