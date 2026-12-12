"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { naira, type DishDTO, type MenuItemDTO, type VendorDTO } from "@oya/shared";
import { useApi } from "@/lib/hooks";
import { useCart } from "@/lib/cart";
import { useSocketEvent } from "@/lib/socket";
import { Food3D } from "../Food3D";
import { CartDrawer } from "../CartDrawer";
import { DishCard, Star } from "./DishCard";
import { DishViewer } from "./DishViewer";
import { CartBar } from "./Home";

export function KitchenPage({ slug }: { slug: string }) {
  const { data, setData, error, loading } = useApi<{ vendor: VendorDTO; menu: MenuItemDTO[] }>(`/vendors/${slug}`);
  const [cat, setCat] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const syncStock = useCart((s) => s.syncStock);

  useSocketEvent(
    undefined,
    "menu:updated",
    (item) => {
      setData((d) => {
        if (!d || item.vendorId !== d.vendor.id) return d;
        const exists = d.menu.some((m) => m.id === item.id);
        return { ...d, menu: exists ? d.menu.map((m) => (m.id === item.id ? item : m)) : [...d.menu, item] };
      });
      syncStock(item);
    },
    (s) => data && s.emit("menu:watch", data.vendor.id),
  );
  useSocketEvent(undefined, "vendor:updated", (v) => setData((d) => (d && d.vendor.id === v.id ? { ...d, vendor: v } : d)));

  const dishes: DishDTO[] = useMemo(() => {
    if (!data) return [];
    const { vendor: v } = data;
    const vendor = { id: v.id, slug: v.slug, name: v.name, rating: v.rating, ratingCount: v.ratingCount, isOpen: v.isOpen, deliveryFee: v.deliveryFee, prepMinutes: v.prepMinutes, area: v.area };
    return data.menu.map((m) => ({ ...m, vendor }));
  }, [data]);
  const categories = useMemo(() => [...new Set(dishes.map((m) => m.category))], [dishes]);
  const available = dishes.filter((d) => d.isAvailable && (!cat || d.category === cat));
  const soldOut = dishes.filter((d) => !d.isAvailable && (!cat || d.category === cat));

  if (error)
    return (
      <div className="grid min-h-dvh place-items-center bg-cream p-6 text-center">
        <div>
          <p className="text-2xl font-semibold text-ink">{error}</p>
          <Link href="/" className="btn-primary mt-6">
            Back home
          </Link>
        </div>
      </div>
    );
  if (loading || !data) return <div className="min-h-dvh animate-pulse bg-cream" />;
  const v = data.vendor;

  return (
    <main className="min-h-dvh bg-cream pb-32">
      <KitchenHero vendor={v} />
      <div className="mx-auto max-w-6xl px-5">
        <div className="-mt-10 relative z-10 rounded-[1.75rem] bg-white p-6 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.35)]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{v.name}</h1>
              <p className="mt-1 text-stone-500">{v.tagline}</p>
            </div>
            <span className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${v.isOpen ? "bg-green-100 text-green-800" : "bg-stone-200 text-stone-600"}`}>{v.isOpen ? "● Open" : "Closed"}</span>
          </div>
          <div className="mt-5 grid grid-cols-3 divide-x divide-stone-100 text-center">
            <Meta top={<span className="flex items-center justify-center gap-1"><Star className="size-4" /> {v.rating.toFixed(1)}</span>} bottom={`${v.ratingCount} ratings`} />
            <Meta top={`${v.prepMinutes + 10}–${v.prepMinutes + 25}`} bottom="minutes" />
            <Meta top={naira(v.deliveryFee)} bottom="delivery" />
          </div>
          <p className="mt-4 truncate text-center text-xs text-stone-400">📍 {v.address}</p>
        </div>

        <div className="no-scrollbar sticky top-0 z-20 -mx-5 mt-6 flex gap-2 overflow-x-auto bg-cream/90 px-5 py-3 backdrop-blur-lg">
          {[null, ...categories].map((c) => (
            <button key={c ?? "all"} onClick={() => setCat(c)} className={`relative shrink-0 rounded-full px-5 py-2.5 text-[15px] font-medium ${cat === c ? "text-white" : "bg-sand text-ink"}`}>
              {cat === c && <motion.span layoutId="k-cat" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
              <span className="relative">{c ?? "Everything"}</span>
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {available.map((d, i) => (
            <DishCard key={d.id} dish={d} index={i} onOpen={() => setOpen(available.indexOf(d))} />
          ))}
        </div>
        {soldOut.length > 0 && (
          <>
            <p className="mt-10 text-sm font-semibold uppercase tracking-widest text-stone-400">Sold out today</p>
            <div className="mt-3 grid grid-cols-2 gap-4 opacity-50 grayscale md:grid-cols-3 lg:grid-cols-4">
              {soldOut.map((d) => (
                <div key={d.id} className="rounded-[1.75rem] bg-sand p-4">
                  <p className="font-semibold text-ink">{d.name}</p>
                  <p className="text-sm text-stone-500">{naira(d.price)}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <DishViewer dishes={available} start={open} onClose={() => setOpen(null)} />
      <CartBar />
      <CartDrawer />
    </main>
  );
}

const Meta = ({ top, bottom }: { top: React.ReactNode; bottom: string }) => (
  <div className="px-2">
    <div className="text-[17px] font-bold text-ink">{top}</div>
    <p className="text-xs text-stone-400">{bottom}</p>
  </div>
);

function KitchenHero({ vendor }: { vendor: VendorDTO }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 100]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, 1.2]);
  return (
    <div ref={ref} className="relative h-[42vh] min-h-[300px] overflow-hidden" style={{ background: vendor.color }}>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.35),transparent_60%)]" />
      <motion.div style={{ y, scale }} className="absolute inset-x-0 bottom-6 top-12">
        <Food3D kind={vendor.heroModel} color="#F59E0B" className="h-full w-full" spin={0.25} />
      </motion.div>
      <div className="absolute inset-x-0 top-0 mx-auto flex max-w-6xl items-center justify-between p-5">
        <Link href="/" aria-label="Back" className="grid size-11 place-items-center rounded-full bg-white/25 text-white backdrop-blur-md transition hover:bg-white/40">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <span className="rounded-full bg-black/15 px-4 py-2 text-xs font-bold uppercase tracking-[0.15em] text-white backdrop-blur-md">{vendor.cuisine}</span>
        <span className="size-11" />
      </div>
    </div>
  );
}
