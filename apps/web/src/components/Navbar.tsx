"use client";
import Link from "next/link";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { useState } from "react";
import { cartTotals, useCart } from "@/lib/cart";
import { useSession } from "@/lib/session";
import { useMounted } from "@/lib/hooks";
import { Logo } from "./Logo";
import { CartDrawer } from "./CartDrawer";

export function Navbar() {
  const { scrollY } = useScroll();
  const [solid, setSolid] = useState(false);
  const [hidden, setHidden] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => {
    setSolid(y > 24);
    setHidden(y > 400 && y > (scrollY.getPrevious() ?? 0));
  });
  const lines = useCart((s) => s.lines);
  const setOpen = useCart((s) => s.setOpen);
  const me = useSession((s) => s.sessions.customer);
  const mounted = useMounted();
  const { count } = cartTotals(lines);

  return (
    <>
      <motion.header
        animate={{ y: hidden ? -90 : 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${solid ? "bg-cream/85 shadow-[0_1px_0_rgba(0,0,0,0.05)] backdrop-blur-lg" : ""}`}
      >
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/#kitchens" className="hidden rounded-full px-3 py-2 text-sm font-medium text-forest hover:bg-forest/5 sm:block">
              Kitchens
            </Link>
            {mounted && me && (
              <Link href="/orders" className="rounded-full px-3 py-2 text-sm font-medium text-forest hover:bg-forest/5">
                My orders
              </Link>
            )}
            <button onClick={() => setOpen(true)} className="btn-primary relative !py-2.5" aria-label="Open cart">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="10" cy="20" r="1.3" />
                <circle cx="17" cy="20" r="1.3" />
              </svg>
              <span className="hidden sm:inline">Cart</span>
              {mounted && count > 0 && (
                <motion.span
                  key={count}
                  initial={{ scale: 0.4 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 500, damping: 15 }}
                  className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-marigold text-[11px] font-bold text-forest-900"
                >
                  {count}
                </motion.span>
              )}
            </button>
          </div>
        </nav>
      </motion.header>
      <CartDrawer />
    </>
  );
}
