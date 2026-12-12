"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, type ReactNode } from "react";

export function Modal({ open, onClose, children, side = "center" }: { open: boolean; onClose: () => void; children: ReactNode; side?: "center" | "right" }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80]" data-lenis-prevent>
          <motion.div
            className="absolute inset-0 bg-forest-900/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          {side === "right" ? (
            <motion.div
              className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-cream shadow-2xl"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
            >
              {children}
            </motion.div>
          ) : (
            <div className="pointer-events-none absolute inset-0 grid place-items-end p-0 sm:place-items-center sm:p-6">
              <motion.div
                className="pointer-events-auto max-h-[92dvh] w-full max-w-2xl overflow-auto rounded-t-[2rem] bg-cream shadow-2xl sm:rounded-[2rem]"
                initial={{ y: 60, opacity: 0, scale: 0.98 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                exit={{ y: 40, opacity: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              >
                {children}
              </motion.div>
            </div>
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
