"use client";
import { motion } from "motion/react";
import { naira, type DishDTO } from "@oya/shared";
import { useFavs } from "@/lib/favs";
import { useMounted } from "@/lib/hooks";
import { FoodVisual } from "../DishImage";

export function Heart({ on, className = "" }: { on: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={on ? "#E5484D" : "none"} stroke={on ? "#E5484D" : "currentColor"} strokeWidth="1.8">
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" strokeLinejoin="round" />
    </svg>
  );
}

export function Star({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="#F5A524">
      <path d="M12 3.5l2.6 5.5 6 .7-4.5 4.1 1.2 5.9L12 16.8 6.7 19.7l1.2-5.9L3.4 9.7l6-.7L12 3.5Z" />
    </svg>
  );
}

export function DishCard({ dish, onOpen, index = 0 }: { dish: DishDTO; onOpen: () => void; index?: number }) {
  const favs = useFavs();
  const mounted = useMounted();
  const fav = mounted && favs.ids.includes(dish.id);
  const closed = !dish.vendor.isOpen;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.55, delay: (index % 4) * 0.05, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.97 }}
      className={`group relative cursor-pointer rounded-[1.75rem] bg-sand p-4 shadow-[0_1px_1px_rgba(0,0,0,0.03),0_14px_30px_-18px_rgba(0,0,0,0.25)] ${closed ? "opacity-60" : ""}`}
      onClick={onOpen}
    >
      <button
        aria-label={fav ? "Remove from favourites" : "Save to favourites"}
        className="absolute left-3 top-3 z-10 grid size-9 place-items-center rounded-full text-stone-700 transition hover:bg-black/5"
        onClick={(e) => {
          e.stopPropagation();
          favs.toggle(dish.id);
        }}
      >
        <motion.span key={String(fav)} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 12 }}>
          <Heart on={fav} className="size-5" />
        </motion.span>
      </button>
      {dish.quantity <= 10 && (
        <span className="absolute right-3 top-4 z-10 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-red-600 shadow-sm">{dish.quantity} left</span>
      )}
      <FoodVisual
        photoUrl={dish.photoUrl}
        kind={dish.model}
        color={dish.color}
        alt={dish.name}
        className="mx-auto mt-4 aspect-[5/4] w-[92%] transition-transform duration-500 ease-out group-hover:-rotate-3 group-hover:scale-[1.06]"
      />
      <p className="mt-3 truncate text-[15px] font-semibold text-ink">{dish.name}</p>
      <p className="truncate text-xs text-stone-500">{closed ? `${dish.vendor.name} · closed` : dish.vendor.name}</p>
      <div className="mt-2 flex items-center justify-between">
        <span className="text-[15px] font-bold text-ink">{naira(dish.price)}</span>
        <span className="flex items-center gap-1 text-sm text-stone-500">
          <Star className="size-4" /> {dish.vendor.rating.toFixed(1)}
        </span>
      </div>
    </motion.div>
  );
}
