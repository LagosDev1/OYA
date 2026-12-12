"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { isActive, naira, type DishDTO, type FoodModel, type OrderDTO, type VendorDTO, type WalletDTO } from "@oya/shared";
import { useApi, useMounted } from "@/lib/hooks";
import { useSocketEvent } from "@/lib/socket";
import { useSession } from "@/lib/session";
import { cartTotals, useCart } from "@/lib/cart";
import { api } from "@/lib/api";
import { Food3D } from "../Food3D";
import { DishImage } from "../DishImage";
import { CartDrawer } from "../CartDrawer";
import { DishCard, Star } from "./DishCard";
import { DishViewer } from "./DishViewer";
import { Modal } from "../Modal";
import { LoginCard } from "../LoginCard";
import { PinIcon, WalletIcon } from "../PayIcons";
import { shortAddress, useAddress } from "@/lib/address";

const CATEGORIES: { model: FoodModel | "all"; label: string; color: string }[] = [
  { model: "all", label: "All", color: "#D9480F" },
  { model: "rice", label: "Rice", color: "#D9480F" },
  { model: "soup", label: "Swallow", color: "#4D7C0F" },
  { model: "skewer", label: "Suya", color: "#92400E" },
  { model: "plantain", label: "Dodo", color: "#F59E0B" },
  { model: "pastry", label: "Pastries", color: "#D97706" },
  { model: "burger", label: "Burgers", color: "#92400E" },
  { model: "drink", label: "Drinks", color: "#B91C1C" },
];

export function Home() {
  const { data, setData, loading, error } = useApi<DishDTO[]>("/dishes");
  const [cat, setCat] = useState<FoodModel | "all">("all");
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  // Live stock: kitchens' changes stream straight into the grid.
  const vendorIds = useMemo(() => [...new Set((data ?? []).map((d) => d.vendor.id))], [data]);
  useSocketEvent(
    undefined,
    "menu:updated",
    (item) => setData((l) => l?.map((d) => (d.id === item.id ? { ...d, ...item } : d)).filter((d) => d.isAvailable) ?? null),
    (s) => vendorIds.forEach((id) => s.emit("menu:watch", id)),
  );
  useSocketEvent(undefined, "vendor:updated", (v) =>
    setData((l) => l?.map((d) => (d.vendor.id === v.id ? { ...d, vendor: { ...d.vendor, isOpen: v.isOpen, rating: v.rating } } : d)) ?? null),
  );

  const filtered = useMemo(
    () =>
      (data ?? []).filter(
        (d) => (cat === "all" || d.model === cat) && (d.name + d.description + d.vendor.name + d.category).toLowerCase().includes(q.toLowerCase()),
      ),
    [data, cat, q],
  );
  const shown = showAll || q || cat !== "all" ? filtered : filtered.slice(0, 8);

  return (
    <main className="min-h-dvh bg-cream pb-32">
      <Hero />
      <div className="mx-auto max-w-6xl px-5">
        <TopRow searching={searching} setSearching={setSearching} q={q} setQ={setQ} />

        <div className="mt-8 flex items-end justify-between">
          <h1 className="text-[28px] font-semibold tracking-tight text-ink sm:text-4xl">{q ? `“${q}”` : "Popular Food"}</h1>
          <button onClick={() => setShowAll((s) => !s)} className="text-[15px] text-stone-500 transition hover:text-ink">
            {showAll ? "show less" : "view all"}
          </button>
        </div>

        <div className="no-scrollbar -mx-5 mt-5 flex gap-2.5 overflow-x-auto px-5 pb-2">
          {CATEGORIES.map((c) => (
            <motion.button
              key={c.model}
              whileTap={{ scale: 0.95 }}
              onClick={() => setCat(c.model)}
              className={`relative flex shrink-0 items-center gap-2 rounded-full py-2 pl-2 pr-5 text-[15px] font-medium transition-colors ${cat === c.model ? "text-white" : "bg-sand text-ink hover:bg-white"}`}
            >
              {cat === c.model && <motion.span layoutId="cat-pill" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
              <span className="relative grid size-9 place-items-center overflow-hidden rounded-full bg-white">
                {c.model === "all" ? <span className="text-base text-ink">✦</span> : <DishImage kind={c.model} color={c.color} className="size-11" />}
              </span>
              <span className="relative">{c.label}</span>
            </motion.button>
          ))}
        </div>

        <PromoBanner />

        {error && <p className="mt-6 rounded-2xl bg-red-50 p-4 text-red-700">{error}</p>}
        <motion.div layout className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {loading && [...Array(8)].map((_, i) => <div key={i} className="aspect-[4/5] animate-pulse rounded-[1.75rem] bg-sand" />)}
          <AnimatePresence mode="popLayout">
            {shown.map((d, i) => (
              <DishCard key={d.id} dish={d} index={i} onOpen={() => setOpen(filtered.indexOf(d))} />
            ))}
          </AnimatePresence>
        </motion.div>
        {!loading && !shown.length && <p className="mt-10 text-center text-stone-500">Nothing matches that yet. Try “jollof” or “suya”.</p>}

        <Kitchens />
        <JoinUs />
      </div>

      <DishViewer dishes={filtered} start={open} onClose={() => setOpen(null)} />
      <CartBar />
      <CartDrawer />
    </main>
  );
}

function Hero() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.7]);
  const opacity = useTransform(scrollYProgress, [0, 0.9], [1, 0]);
  return (
    <div ref={ref} className="relative h-[38vh] min-h-[280px] max-h-[440px] overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_60%,#ffffff_0%,#f3f2f0_35%,transparent_70%)]" />
      <Link href="/" className="absolute left-5 top-5 z-10 flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-xl bg-ink text-white">
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
            <circle cx="12" cy="12" r="6.5" />
            <path d="M18.5 12h3" />
          </svg>
        </span>
        <span className="text-xl font-bold tracking-tight text-ink">oya</span>
      </Link>
      <AddressButton />
      <motion.div style={{ y, scale, opacity }} className="absolute inset-x-0 bottom-0 top-[8%] mx-auto max-w-2xl">
        <Food3D kind="rice" color="#D9480F" className="h-full w-full" spin={0.25} zoom={0.78} />
      </motion.div>
    </div>
  );
}

function TopRow({ searching, setSearching, q, setQ }: { searching: boolean; setSearching: (b: boolean) => void; q: string; setQ: (s: string) => void }) {
  const mounted = useMounted();
  const me = useSession((s) => s.sessions.customer);
  const [active, setActive] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [signIn, setSignIn] = useState(false);
  useEffect(() => {
    if (!me) return setBalance(null);
    api<OrderDTO[]>("/orders", { role: "customer" })
      .then((l) => setActive(l.some((o) => isActive(o.status))))
      .catch(() => {});
    api<WalletDTO>("/wallet", { role: "customer" })
      .then((w) => setBalance(w.balance))
      .catch(() => {});
  }, [me]);

  return (
    <div className="relative flex h-14 items-center justify-between">
      <AnimatePresence mode="wait" initial={false}>
        {searching ? (
          <motion.div key="s" initial={{ opacity: 0, width: "40%" }} animate={{ opacity: 1, width: "100%" }} exit={{ opacity: 0, width: "40%" }} className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 shadow-sm">
            <SearchIcon />
            <input autoFocus className="flex-1 bg-transparent text-[15px] outline-none" placeholder="Search jollof, suya, amala…" value={q} onChange={(e) => setQ(e.target.value)} />
            <button
              className="text-sm text-stone-500"
              onClick={() => {
                setQ("");
                setSearching(false);
              }}
            >
              Cancel
            </button>
          </motion.div>
        ) : (
          <motion.div key="r" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex w-full items-center justify-between">
            <button onClick={() => setSearching(true)} className="flex h-11 items-center gap-2 rounded-full bg-white pl-3 pr-5 text-stone-400 shadow-sm transition hover:text-ink">
              <SearchIcon />
              <span className="text-[15px]">Search food</span>
            </button>
            {mounted && me ? (
              <div className="flex items-center gap-2">
                <Link href="/wallet" className="flex h-11 items-center gap-2 rounded-full bg-ink pl-3 pr-4 text-sm font-semibold text-white shadow-sm transition active:scale-95">
                  <WalletIcon className="size-5" />
                  {balance === null ? "Wallet" : naira(balance)}
                </Link>
                <Link href="/orders" className="relative" aria-label="My orders">
                  <span className="grid size-11 place-items-center rounded-full bg-gradient-to-br from-[#5b8def] to-[#1f4d3a] text-sm font-bold text-white ring-2 ring-white">
                    {(me.user.name ?? me.user.phone.replace("+234", ""))[0]!.toUpperCase()}
                  </span>
                  {active && <span className="absolute right-0 top-0 size-3 rounded-full bg-[#E5484D] ring-2 ring-cream" />}
                </Link>
              </div>
            ) : (
              <button onClick={() => setSignIn(true)} className="h-11 rounded-full bg-ink px-5 text-sm font-semibold text-white shadow-sm transition active:scale-95">
                Sign in
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <Modal open={signIn} onClose={() => setSignIn(false)}>
        <div className="flex justify-center px-4 pb-6 pt-5 sm:p-8">
          <LoginCard role="customer" demo={[{ label: "Demo customer", phone: "08030000000" }]} onDone={() => setSignIn(false)} />
        </div>
      </Modal>
    </div>
  );
}

/** Top-right corner of the landing page: where to deliver. Tap to change. */
function AddressButton() {
  const mounted = useMounted();
  const address = useAddress((s) => s.address);
  const save = useAddress((s) => s.set);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  return (
    <>
      <button
        onClick={() => {
          setDraft(address);
          setOpen(true);
        }}
        className="absolute right-5 top-5 z-10 flex max-w-[58%] items-center gap-2 rounded-full bg-white/80 py-1.5 pl-2 pr-4 text-left shadow-sm backdrop-blur transition hover:bg-white"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-white">
          <PinIcon className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-[11px] leading-tight text-stone-400">Deliver to</span>
          <span className="block truncate text-sm font-semibold leading-tight text-ink">{mounted && address ? shortAddress(address) : "Add address"}</span>
        </span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)}>
        <div className="space-y-4 p-6 sm:p-8">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink">Where should we deliver?</h2>
            <p className="text-sm text-stone-500">Street, house number and a landmark the rider can spot.</p>
          </div>
          <textarea
            autoFocus
            className="input min-h-28 !bg-white !ring-0 focus:!ring-2 focus:!ring-ink"
            placeholder="e.g. 14 Church Street, Ilesa. Blue gate opposite the mosque"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button
            className="btn-primary w-full !py-4"
            disabled={draft.trim().length < 5}
            onClick={() => {
              save(draft);
              setOpen(false);
            }}
          >
            Save address
          </button>
        </div>
      </Modal>
    </>
  );
}

const SearchIcon = ({ big }: { big?: boolean }) => (
  <svg viewBox="0 0 24 24" className={big ? "size-7" : "size-5 text-stone-400"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);

function PromoBanner() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      whileHover={{ scale: 1.01 }}
      className="relative mt-5 flex h-36 items-center overflow-hidden rounded-[1.75rem] bg-ink sm:h-44"
    >
      <div className="absolute inset-y-0 left-0 w-[55%] bg-[radial-gradient(circle_at_30%_50%,#3a3a3a,transparent_70%)]" />
      <motion.div initial={{ rotate: -18, x: -20 }} whileInView={{ rotate: -10, x: 0 }} transition={{ type: "spring", stiffness: 60 }} className="relative -ml-4 h-[112%] w-[50%] sm:w-[34%]">
        <DishImage kind="skewer" color="#92400E" className="h-full w-full" />
      </motion.div>
      <div className="relative ml-auto pr-6 text-right sm:pr-12">
        <p className="text-2xl font-light text-white sm:text-4xl">Free delivery</p>
        <p className="mt-1 text-sm text-stone-400">on your first order · learn more…</p>
      </div>
      <motion.div
        className="pointer-events-none absolute inset-y-0 w-24 -skew-x-12 bg-white/10 blur-md"
        initial={{ left: "-20%" }}
        animate={{ left: "120%" }}
        transition={{ repeat: Infinity, duration: 3.5, repeatDelay: 2, ease: "easeInOut" }}
      />
    </motion.div>
  );
}

function Kitchens() {
  const { data } = useApi<VendorDTO[]>("/vendors");
  return (
    <section className="mt-14">
      <div className="flex items-end justify-between">
        <h2 className="text-[26px] font-semibold tracking-tight text-ink">Kitchens near you</h2>
        <span className="text-[15px] text-stone-500">{data?.filter((v) => v.isOpen).length ?? 0} open now</span>
      </div>
      <div className="no-scrollbar -mx-5 mt-5 flex snap-x gap-4 overflow-x-auto px-5 pb-4">
        {(data ?? []).map((v, i) => (
          <motion.div key={v.id} initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }} className="snap-start">
            <Link href={`/k/${v.slug}`} className={`group block w-64 rounded-[1.75rem] bg-sand p-4 shadow-[0_14px_30px_-18px_rgba(0,0,0,0.25)] transition hover:-translate-y-1 ${v.isOpen ? "" : "opacity-60"}`}>
              <div className="relative h-36 overflow-hidden rounded-[1.25rem]" style={{ background: v.color }}>
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(255,255,255,0.35),transparent_60%)]" />
                <DishImage kind={v.heroModel} color="#F59E0B" className="absolute inset-x-4 inset-y-1 transition duration-500 group-hover:scale-110" />
                <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold ${v.isOpen ? "bg-white text-ink" : "bg-black/50 text-white"}`}>{v.isOpen ? "Open" : "Closed"}</span>
              </div>
              <p className="mt-3 truncate text-[16px] font-semibold text-ink">{v.name}</p>
              <div className="mt-1 flex items-center justify-between text-sm text-stone-500">
                <span className="truncate">{v.cuisine}</span>
                <span className="flex shrink-0 items-center gap-1">
                  <Star className="size-4" /> {v.rating.toFixed(1)}
                </span>
              </div>
              <p className="mt-1 text-xs text-stone-400">
                {v.prepMinutes + 10}–{v.prepMinutes + 25} min · {naira(v.deliveryFee)} delivery
              </p>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function JoinUs() {
  return (
    <section className="mt-12 grid gap-4 sm:grid-cols-2">
      {[
        { h: "Cook with Oya", p: "Get orders from across town. Manage your menu and portions from your phone.", href: "/vendor", dark: true },
        { h: "Ride with Oya", p: "Go online when you want. Get paid for every delivery.", href: "/rider", dark: false },
      ].map((c) => (
        <Link key={c.h} href={c.href} className={`group flex items-center justify-between rounded-[1.75rem] p-7 transition hover:-translate-y-1 ${c.dark ? "bg-ink text-white" : "bg-sand text-ink"}`}>
          <div>
            <p className="text-xl font-semibold">{c.h}</p>
            <p className={`mt-1 max-w-xs text-sm ${c.dark ? "text-stone-400" : "text-stone-500"}`}>{c.p}</p>
          </div>
          <span className={`grid size-11 shrink-0 place-items-center rounded-full transition group-hover:translate-x-1 ${c.dark ? "bg-white text-ink" : "bg-ink text-white"}`}>→</span>
        </Link>
      ))}
      <p className="pt-6 text-center text-xs text-stone-400 sm:col-span-2">© {new Date().getFullYear()} Oya · Whatever you need, we go bring am.</p>
    </section>
  );
}

export function CartBar() {
  const mounted = useMounted();
  const { lines, vendor, setOpen } = useCart();
  const { count, total } = cartTotals(lines, vendor?.deliveryFee);
  return (
    <AnimatePresence>
      {mounted && count > 0 && (
        <motion.button
          initial={{ y: 120, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 120, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
          onClick={() => setOpen(true)}
          className="fixed inset-x-5 bottom-5 z-40 mx-auto flex h-16 max-w-md items-center justify-between rounded-full bg-ink pl-3 pr-6 text-white shadow-[0_20px_40px_-12px_rgba(0,0,0,0.45)]"
        >
          <span className="flex min-w-0 items-center gap-3">
            <motion.span key={count} initial={{ scale: 0.5 }} animate={{ scale: 1 }} className="grid size-10 place-items-center rounded-full bg-white text-sm font-bold text-ink">
              {count}
            </motion.span>
            <span className="truncate text-[15px] font-medium">View cart</span>
          </span>
          <span className="font-semibold">{naira(total)}</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
