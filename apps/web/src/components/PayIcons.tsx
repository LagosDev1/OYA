const s = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export const CardIcon = ({ className = "size-6" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} {...s}>
    <rect x="2.5" y="5" width="19" height="14" rx="3" />
    <path d="M2.5 10h19M6.5 15h3" />
  </svg>
);
export const BankIcon = ({ className = "size-6" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} {...s}>
    <path d="M3 9.5 12 4l9 5.5M5 10v7M9.5 10v7M14.5 10v7M19 10v7M3 20h18" />
  </svg>
);
export const WalletIcon = ({ className = "size-6" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} {...s}>
    <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3" />
    <rect x="3" y="8" width="18" height="12" rx="3" />
    <path d="M16.5 14h1" strokeWidth={2.6} />
  </svg>
);
export const CashIcon = ({ className = "size-6" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} {...s}>
    <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
    <circle cx="12" cy="12" r="2.6" />
    <path d="M6 9.5v.01M18 14.5v.01" strokeWidth={2.6} />
  </svg>
);
export const PinIcon = ({ className = "size-5" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} {...s}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
    <circle cx="12" cy="10" r="2.3" />
  </svg>
);
export const LockIcon = ({ className = "size-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} {...s}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </svg>
);
