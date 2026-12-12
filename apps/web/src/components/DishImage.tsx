"use client";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import type { FoodModel } from "@oya/shared";

const done = new Map<string, string>();
const pending = new Map<string, Promise<string>>();

/** Photo-like image of a 3D dish, rendered on demand and cached for the session. */
export function useDishImage(kind: FoodModel, color: string) {
  const key = `${kind}:${color}`;
  const [src, setSrc] = useState<string | null>(() => done.get(key) ?? null);
  useEffect(() => {
    if (done.has(key)) return setSrc(done.get(key)!);
    let live = true;
    let p = pending.get(key);
    if (!p) {
      p = import("./food3d/snapshot").then((m) => m.snapshot(kind, color));
      pending.set(key, p);
    }
    p.then((s) => {
      done.set(key, s);
      if (live) setSrc(s);
    }).catch(() => {});
    return () => {
      live = false;
    };
  }, [key, kind, color]);
  return src;
}

export function DishImage({ kind, color, className = "", alt = "" }: { kind: FoodModel; color: string; className?: string; alt?: string }) {
  const src = useDishImage(kind, color);
  return (
    <div className={`${/\b(absolute|fixed)\b/.test(className) ? "" : "relative "}${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <motion.img
          src={src}
          alt={alt}
          draggable={false}
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_18px_18px_rgba(0,0,0,0.18)]"
        />
      ) : (
        <div className="absolute inset-[18%] animate-pulse rounded-full bg-black/5" />
      )}
    </div>
  );
}

/** Backdrop colour per kind of dish for the full-screen viewer. */
export const BACKDROP: Record<FoodModel, string> = {
  rice: "#F0A35E",
  soup: "#9CC08A",
  skewer: "#D29A6C",
  drink: "#EE8C8C",
  pastry: "#EFC56F",
  plantain: "#F4C95D",
  burger: "#D8A877",
};

/** A kitchen's real photo when they've uploaded one, otherwise the 3D dish render. */
export function FoodVisual({
  photoUrl,
  kind,
  color,
  className = "",
  alt = "",
  shape = "rounded",
}: {
  photoUrl?: string | null;
  kind: FoodModel;
  color: string;
  className?: string;
  alt?: string;
  shape?: "rounded" | "circle";
}) {
  if (!photoUrl) return <DishImage kind={kind} color={color} className={className} alt={alt} />;
  return (
    <div className={`${/\b(absolute|fixed)\b/.test(className) ? "" : "relative "}${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <motion.img
        src={photoUrl}
        alt={alt}
        draggable={false}
        loading="lazy"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className={`absolute inset-0 h-full w-full object-cover shadow-[0_18px_30px_-12px_rgba(0,0,0,0.35)] ${shape === "circle" ? "rounded-full" : "rounded-[1.25rem]"}`}
      />
    </div>
  );
}
