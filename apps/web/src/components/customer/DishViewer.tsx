"use client";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { naira, type DishDTO } from "@oya/shared";
import { useFavs } from "@/lib/favs";
import { useAddToCart } from "@/lib/useAddToCart";
import { useCart } from "@/lib/cart";
import { BACKDROP, DishImage, FoodVisual } from "../DishImage";
import { Food3D } from "../Food3D";
import { Heart, Star } from "./DishCard";

/**
 * Full-screen dish viewer: the dish floats in live 3D on a colour that matches it,
 * neighbours peek in from the sides, swipe or use arrow keys to move between dishes.
 */
export function DishViewer({ dishes, start, onClose }: { dishes: DishDTO[]; start: number | null; onClose: () => void }) {
  return <AnimatePresence>{start !== null && dishes[start] && <Viewer key="viewer" dishes={dishes} start={start} onClose={onClose} />}</AnimatePresence>;
}

function Viewer({ dishes, start, onClose }: { dishes: DishDTO[]; start: number; onClose: () => void }) {
  const [[index, dir], setState] = useState<[number, number]>([start, 0]);
  const [qty, setQty] = useState(1);
  const [ready, setReady] = useState(false);
  const add = useAddToCart();
  const favs = useFavs();
  const setCartOpen = useCart((s) => s.setOpen);
  const dish = dishes[index]!;
  const prev = dishes[(index - 1 + dishes.length) % dishes.length]!;
  const next = dishes[(index + 1) % dishes.length]!;
  const bg = BACKDROP[dish.model];

  const go = useCallback(
    (d: number) => {
      if (dishes.length < 2) return;
      setReady(false);
      setQty(1);
      setState(([i]) => [(i + d + dishes.length) % dishes.length, d]);
    },
    [dishes.length],
  );

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", k);
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.documentElement.style.overflow = "";
    };
  }, [go, onClose]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -70 || info.velocity.x < -400) go(1);
    else if (info.offset.x > 70 || info.velocity.x > 400) go(-1);
  };

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex flex-col overflow-hidden"
      data-lenis-prevent
      initial={{ opacity: 0, scale: 1.04 }}
      animate={{ opacity: 1, scale: 1, backgroundColor: bg }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* soft light + giant watermark */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(255,255,255,0.45),transparent_55%)]" />
      <AnimatePresence mode="popLayout" custom={dir}>
        <motion.p
          key={dish.id + "wm"}
          custom={dir}
          initial={{ opacity: 0, x: dir * 120 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: dir * -120 }}
          transition={{ duration: 0.5 }}
          className="pointer-events-none absolute inset-x-0 top-[18%] select-none whitespace-nowrap text-center text-[22vw] font-extrabold uppercase leading-none tracking-tighter text-white/15 sm:text-[12rem]"
        >
          {dish.category}
        </motion.p>
      </AnimatePresence>

      {/* top bar */}
      <div className="relative z-10 flex items-start justify-between px-5 pt-5">
        <button onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full bg-white/25 text-white backdrop-blur-md transition hover:bg-white/40">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <motion.div
          key={dish.vendor.id}
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="-mt-5 rounded-b-[1.6rem] bg-black/15 px-6 pb-3 pt-7 text-center text-white backdrop-blur-md"
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-white/70">from</p>
          <p className="max-w-[46vw] truncate text-sm font-extrabold uppercase tracking-[0.12em]">{dish.vendor.name}</p>
        </motion.div>
        <button
          onClick={() => favs.toggle(dish.id)}
          aria-label="Save to favourites"
          className="grid size-11 place-items-center rounded-full bg-white/25 text-white backdrop-blur-md transition hover:bg-white/40"
        >
          <Heart on={favs.ids.includes(dish.id)} className="size-5" />
        </button>
      </div>

      {/* carousel */}
      <motion.div
        className="relative z-0 flex min-h-0 flex-1 cursor-grab items-center justify-center active:cursor-grabbing"
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.22}
        onDragEnd={onDragEnd}
      >
        {dishes.length > 1 && (
          <>
            <button aria-label="Previous dish" onClick={() => go(-1)} className="absolute left-[-14%] top-1/2 w-[42%] max-w-xs -translate-y-1/2 opacity-60 blur-[1px] transition hover:opacity-90 sm:left-[2%] sm:w-[24%]">
              <FoodVisual photoUrl={prev.photoUrl} shape="circle" kind={prev.model} color={prev.color} className="aspect-square w-full scale-90" />
            </button>
            <button aria-label="Next dish" onClick={() => go(1)} className="absolute right-[-14%] top-1/2 w-[42%] max-w-xs -translate-y-1/2 opacity-60 blur-[1px] transition hover:opacity-90 sm:right-[2%] sm:w-[24%]">
              <FoodVisual photoUrl={next.photoUrl} shape="circle" kind={next.model} color={next.color} className="aspect-square w-full scale-90" />
            </button>
          </>
        )}
        <AnimatePresence mode="popLayout" custom={dir} initial={false}>
          <motion.div
            key={dish.id}
            custom={dir}
            initial={{ x: dir * 260, scale: 0.6, opacity: 0, rotate: dir * 12 }}
            animate={{ x: 0, scale: 1, opacity: 1, rotate: 0 }}
            exit={{ x: dir * -260, scale: 0.6, opacity: 0, rotate: dir * -12 }}
            transition={{ type: "spring", stiffness: 210, damping: 26 }}
            className="relative aspect-square h-full max-h-[440px] w-auto max-w-[82vw]"
          >
            {dish.photoUrl ? (
              <FoodVisual photoUrl={dish.photoUrl} shape="circle" kind={dish.model} color={dish.color} alt={dish.name} className="absolute inset-[8%]" />
            ) : (
              <>
                <DishImage kind={dish.model} color={dish.color} className={`absolute inset-0 transition-opacity duration-300 ${ready ? "opacity-0" : "opacity-100"}`} />
                <Food3D kind={dish.model} color={dish.color} className="absolute inset-0" spin={0.45} float zoom={1.12} onReady={() => setReady(true)} />
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* dots */}
      {dishes.length > 1 && dishes.length <= 12 && (
        <div className="relative z-10 mb-4 flex justify-center gap-1.5">
          {dishes.map((d, i) => (
            <motion.span key={d.id} animate={{ width: i === index ? 22 : 6, opacity: i === index ? 1 : 0.5 }} className="h-1.5 rounded-full bg-white" />
          ))}
        </div>
      )}

      {/* bottom sheet */}
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 260, damping: 30, delay: 0.05 }}
        className="relative z-10 mx-auto w-full max-w-xl rounded-t-[2.25rem] bg-white px-7 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-7 shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.3)]"
      >
        <div className="mx-auto -mt-3 mb-4 h-1 w-10 rounded-full bg-stone-200" />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={dish.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
            <p className="flex items-start text-ink">
              <span className="mt-1 text-base font-semibold">₦</span>
              <span className="text-4xl font-bold tracking-tight">{dish.price.toLocaleString("en-NG")}</span>
            </p>
            <h2 className="mt-2 text-[28px] font-bold leading-tight tracking-tight text-ink">{dish.name}</h2>
            <p className="mt-2 line-clamp-3 text-[15px] leading-relaxed text-stone-500">{dish.description || "Freshly made today."}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-500">
              <span className="flex items-center gap-1">
                <Star className="size-4" /> <b className="text-ink">{dish.vendor.rating.toFixed(1)}</b> ({dish.vendor.ratingCount})
              </span>
              <span>⏱ {dish.vendor.prepMinutes + 10}–{dish.vendor.prepMinutes + 25} min</span>
              <span className={dish.quantity <= 10 ? "font-semibold text-red-600" : ""}>{dish.quantity} left today</span>
            </div>
          </motion.div>
        </AnimatePresence>
        <div className="mt-6 flex items-center gap-3">
          <div className="flex items-center gap-1 rounded-full bg-sand p-1.5">
            <button className="grid size-10 place-items-center rounded-full bg-white text-lg font-semibold shadow-sm disabled:opacity-40" disabled={qty <= 1} onClick={() => setQty((q) => q - 1)}>
              −
            </button>
            <span className="w-7 text-center font-bold">{qty}</span>
            <button className="grid size-10 place-items-center rounded-full bg-white text-lg font-semibold shadow-sm disabled:opacity-40" disabled={qty >= dish.quantity} onClick={() => setQty((q) => q + 1)}>
              +
            </button>
          </div>
          <motion.button
            whileTap={{ scale: 0.97 }}
            disabled={!dish.vendor.isOpen}
            onClick={() => {
              if (add(dish, qty)) {
                onClose();
                setTimeout(() => setCartOpen(true), 350);
              }
            }}
            className="flex h-[52px] flex-1 items-center justify-center rounded-full bg-ink text-[15px] font-semibold text-white transition hover:bg-stone-800 disabled:opacity-40"
          >
            {dish.vendor.isOpen ? `Get it · ${naira(dish.price * qty)}` : "Kitchen closed"}
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}
