import Link from "next/link";

export function Logo({ suffix, href = "/", light = false }: { suffix?: string; href?: string; light?: boolean }) {
  return (
    <Link href={href} className={`group flex items-center gap-2 ${light ? "text-cream" : "text-forest"}`}>
      <span className="relative grid size-9 place-items-center rounded-2xl bg-marigold text-forest-900 transition-transform duration-500 group-hover:rotate-[-12deg]">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <circle cx="12" cy="12" r="6.5" />
          <path d="M18.5 12h3M16.5 7l2-2" />
        </svg>
      </span>
      <span className="font-display text-2xl font-semibold tracking-tight">oya</span>
      {suffix && (
        <span className={`chip ${light ? "bg-white/10 text-cream" : "bg-forest/10 text-forest"} uppercase tracking-wider`}>{suffix}</span>
      )}
    </Link>
  );
}
