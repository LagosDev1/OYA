"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { naira, type MenuItemDTO, type VendorDTO } from "@oya/shared";
import { useApi } from "@/lib/hooks";
import { useCart } from "@/lib/cart";
import { useSocketEvent } from "@/lib/socket";
import { Food3D } from "../Food3D";
import { Modal } from "../Modal";
import { Reveal, Tilt } from "../Motion";
import { toast } from "../Toast";

export function KitchenPage({ slug }: { slug: string }) {
  const { data, setData, error, loading } = useApi<{ vendor: VendorDTO; menu: MenuItemDTO[] }>(`/vendors/${slug}`);
  const [viewing, setViewing] = useState<MenuItemDTO | null>(null);
  const [cat, setCat] = useState<string | null>(null);
  const cart = useCart();

  // Live: stock and open/closed changes stream in from the kitchen.
  useSocketEvent(
    undefined,
    "menu:updated",
    (item) => {
      setData((d) => {
        if (!d) return d;
        const exists = d.menu.some((m) => m.id === item.id);
        return { ...d, menu: exists ? d.menu.map((m) => (m.id === item.id ? item : m)) : [...d.menu, item] };
      });
      cart.syncStock(item);
    },
    (s) => data && s.emit("menu:watch", data.vendor.id),
  );
  useSocketEvent(undefined, "vendor:updated", (v) => setData((d) => (d && d.vendor.id === v.id ? { ...d, vendor: v } : d)));

  const categories = useMemo(() => [...new Set((data?.menu ?? []).map((m) => m.category))], [data]);

  if (error)
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div>
          <p className="font-display text-3xl text-forest">{error}</p>
          <Link href="/" className="btn-primary mt-6">
            Back to kitchens
          </Link>
        </div>
      </div>
    );
  if (loading || !data) return <div className="min-h-dvh animate-pulse bg-sand" />;
  const { vendor, menu } = data;

  const add = (item: MenuItemDTO) => {
    if (!vendor.isOpen) return toast.error(`${vendor.name} is closed right now.`);
    const inCart = cart.lines.find((l) => l.item.id === item.id)?.quantity ?? 0;
    if (inCart >= item.quantity) return toast.error(`Only ${item.quantity} ${item.name} left today.`);
    if (cart.add(vendor, item) === "other-vendor") {
      if (confirm(`Your cart has food from ${cart.vendor?.name}. Start a new cart from ${vendor.name}?`)) {
        cart.clear();
        cart.add(vendor, item);
      } else return;
    }
    toast.ok(`Added ${item.name}`);
  };

  const shown = cat ? menu.filter((m) => m.category === cat) : menu;

  return (
    <main className="pb-32">
      <KitchenHero vendor={vendor} />

      <div className="sticky top-0 z-30 border-b border-black/5 bg-cream/90 backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-3 sm:px-6">
          {[null, ...categories].map((c) => (
            <button
              key={c ?? "all"}
              onClick={() => setCat(c)}
              className={`relative shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${cat === c ? "text-cream" : "text-forest"}`}
            >
              {cat === c && <motion.span layoutId="menu-cat" className="absolute inset-0 rounded-full bg-forest" />}
              <span className="relative">{c ?? "Everything"}</span>
            </button>
          ))}
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        <motion.div layout className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {shown.map((m, i) => {
              const soldOut = !m.isAvailable;
              const inCart = cart.lines.find((l) => l.item.id === m.id)?.quantity ?? 0;
              return (
                <motion.div key={m.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
                  <Reveal delay={(i % 3) * 0.06}>
                    <Tilt max={7}>
                      <article className={`group overflow-hidden rounded-[2rem] bg-white ring-1 ring-black/5 transition hover:shadow-2xl ${soldOut ? "opacity-60" : ""}`}>
                        <button onClick={() => setViewing(m)} className="relative block h-60 w-full bg-gradient-to-b from-sand to-white" aria-label={`View ${m.name} in 3D`}>
                          <Food3D kind={m.model} color={m.color} className="absolute inset-0" spin={0.35} float={false} />
                          <span className="chip absolute bottom-3 right-3 bg-white/90 text-forest opacity-0 shadow transition group-hover:opacity-100">↻ View in 3D</span>
                          <StockBadge item={m} />
                        </button>
                        <div className="p-5">
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="font-display text-xl font-semibold text-forest">{m.name}</h3>
                            <p className="font-bold text-forest">{naira(m.price)}</p>
                          </div>
                          <p className="mt-1 line-clamp-2 min-h-10 text-sm text-stone-600">{m.description}</p>
                          <div className="mt-4 flex items-center gap-2">
                            {inCart > 0 ? (
                              <div className="flex flex-1 items-center justify-between rounded-full bg-forest p-1 text-cream">
                                <button className="grid size-9 place-items-center rounded-full bg-white/10 text-lg" onClick={() => cart.setQty(m.id, inCart - 1)}>
                                  −
                                </button>
                                <motion.span key={inCart} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-semibold">
                                  {inCart} in cart
                                </motion.span>
                                <button className="grid size-9 place-items-center rounded-full bg-marigold text-lg text-forest-900" onClick={() => add(m)}>
                                  +
                                </button>
                              </div>
                            ) : (
                              <button className="btn-accent flex-1" disabled={soldOut || !vendor.isOpen} onClick={() => add(m)}>
                                {soldOut ? "Sold out today" : "Add to cart"}
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    </Tilt>
                  </Reveal>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      </section>

      <Modal open={!!viewing} onClose={() => setViewing(null)}>
        {viewing && (
          <div>
            <div className="relative h-[52vh] min-h-80 bg-gradient-to-b from-sand to-cream">
              <Food3D kind={viewing.model} color={viewing.color} interactive className="absolute inset-0" zoom={1.1} />
              <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-white/80 px-3 py-1 text-xs text-stone-600">
                Drag to spin · pinch or scroll to zoom
              </p>
              <button onClick={() => setViewing(null)} className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white shadow" aria-label="Close">
                ✕
              </button>
            </div>
            <div className="p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-display text-3xl font-semibold text-forest">{viewing.name}</h3>
                  <p className="mt-1 text-stone-600">{viewing.description}</p>
                </div>
                <p className="font-display text-2xl font-semibold text-forest">{naira(viewing.price)}</p>
              </div>
              <button
                className="btn-accent mt-6 w-full !py-4 text-base"
                disabled={!viewing.isAvailable || !vendor.isOpen}
                onClick={() => {
                  add(viewing);
                  setViewing(null);
                }}
              >
                {viewing.isAvailable ? `Add to cart · ${naira(viewing.price)}` : "Sold out today"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <AnimatePresence>
        {cart.lines.length > 0 && cart.vendor?.id === vendor.id && (
          <motion.button
            initial={{ y: 120 }}
            animate={{ y: 0 }}
            exit={{ y: 120 }}
            onClick={() => cart.setOpen(true)}
            className="btn-primary fixed inset-x-4 bottom-4 z-40 mx-auto max-w-md !py-4 text-base shadow-2xl"
          >
            View cart · {cart.lines.reduce((s, l) => s + l.quantity, 0)} items ·{" "}
            {naira(cart.lines.reduce((s, l) => s + l.quantity * l.item.price, 0))}
          </motion.button>
        )}
      </AnimatePresence>
    </main>
  );
}

function StockBadge({ item }: { item: MenuItemDTO }) {
  if (!item.isAvailable) return <span className="chip absolute left-3 top-3 bg-stone-800 text-white">Sold out</span>;
  if (item.quantity <= 10)
    return (
      <motion.span key={item.quantity} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="chip absolute left-3 top-3 bg-red-600 text-white">
        🔥 Only {item.quantity} left
      </motion.span>
    );
  return <span className="chip absolute left-3 top-3 bg-white/90 text-forest">{item.quantity} left today</span>;
}

function KitchenHero({ vendor }: { vendor: VendorDTO }) {
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const heroScale = useTransform(scrollYProgress, [0, 1], [1, 1.25]);
  return (
    <div ref={heroRef} className="relative h-[70svh] min-h-[460px] overflow-hidden" style={{ background: vendor.color }}>
        <motion.div style={{ y: heroY, scale: heroScale }} className="absolute inset-0">
          <Food3D kind={vendor.heroModel} color="#F59E0B" className="absolute inset-x-0 top-10 bottom-0 opacity-90" spin={0.25} zoom={0.9} />
        </motion.div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-4 pb-10 text-cream sm:px-6">
          <Link href="/#kitchens" className="mb-4 inline-flex items-center gap-1 text-sm text-cream/80 hover:text-cream">
            ← All kitchens
          </Link>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="font-display text-5xl font-semibold sm:text-7xl">
            {vendor.name}
          </motion.h1>
          <p className="mt-2 max-w-xl text-lg text-cream/85">{vendor.tagline}</p>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            <span className={`chip ${vendor.isOpen ? "bg-green-500 text-white" : "bg-stone-700 text-white"}`}>{vendor.isOpen ? "Open now" : "Closed"}</span>
            <span className="chip bg-white/15 text-cream">★ {vendor.rating.toFixed(1)} ({vendor.ratingCount})</span>
            <span className="chip bg-white/15 text-cream">📍 {vendor.address}</span>
            <span className="chip bg-white/15 text-cream">🛵 {naira(vendor.deliveryFee)} delivery</span>
          </div>
        </div>
      </div>
  );
}
