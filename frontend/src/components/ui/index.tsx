import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { AnimatePresence, animate, motion, useInView } from "framer-motion";

/* ================================================================ Button */
type Variant = "primary" | "amber" | "outline" | "ghost" | "danger";
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
}

export function Button({ variant = "primary", loading, children, className = "", disabled, ...rest }: BtnProps) {
  const cls: Record<Variant, string> = {
    primary: "btn-primary btn-shine",
    amber: "btn-amber btn-shine",
    outline: "btn-outline",
    ghost: "btn-ghost",
    danger: "btn-danger",
  };
  return (
    <button className={`btn ${cls[variant]} ${className}`} disabled={disabled || loading} {...rest}>
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}

/* ================================================================= Input */
interface FieldProps {
  label?: string;
  error?: string;
  hint?: string;
}
export function Field({ label, error, hint, children }: FieldProps & { children: ReactNode }) {
  return (
    <div>
      {label && <label className="label">{label}</label>}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-ink/50 dark:text-cream/40">{hint}</p>}
      {error && <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

export function Input({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`input ${className}`} {...rest} />;
}

export function Textarea({ className = "", ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`input min-h-24 resize-y ${className}`} {...rest} />;
}

export function Select({ className = "", children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`input cursor-pointer ${className}`} {...rest}>
      {children}
    </select>
  );
}

/* ================================================================= Badge */
const badgeTones: Record<string, string> = {
  green: "bg-leaf/15 text-forest dark:text-mint border-leaf/30",
  amber: "bg-amber/20 text-amber-deep dark:text-amber border-amber/40",
  red: "bg-red-600/10 text-red-700 dark:text-red-400 border-red-500/30",
  blue: "bg-sky-600/10 text-sky-700 dark:text-sky-300 border-sky-500/30",
  slate: "bg-ink/8 text-ink/70 dark:text-cream/60 border-ink/15 dark:border-cream/20",
};

export function Badge({ tone = "slate", children, className = "" }: { tone?: string; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${badgeTones[tone] ?? badgeTones.slate} ${className}`}>
      {children}
    </span>
  );
}

/* ================================================================ Rating */
export function Rating({ value, count, size = 14, interactive = false, onChange }: { value: number; count?: number; size?: number; interactive?: boolean; onChange?: (v: number) => void }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={`${value.toFixed(1)} / 5`}>
      <span className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((i) => {
          const filled = value >= i - 0.25;
          const half = !filled && value >= i - 0.75;
          return (
            <button
              key={i}
              type="button"
              disabled={!interactive}
              onClick={() => onChange?.(i)}
              className={interactive ? "cursor-pointer transition hover:scale-125" : "cursor-default"}
              aria-label={`${i} star`}
            >
              <svg width={size} height={size} viewBox="0 0 24 24">
                <defs>
                  <linearGradient id={`half-${i}`}>
                    <stop offset="50%" stopColor="#d9a441" />
                    <stop offset="50%" stopColor="#d9d2bf" />
                  </linearGradient>
                </defs>
                <path
                  d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
                  fill={filled ? "#d9a441" : half ? `url(#half-${i})` : "#d9d2bf"}
                />
              </svg>
            </button>
          );
        })}
      </span>
      <span className="text-xs font-semibold text-ink/70 dark:text-cream/60">
        {value.toFixed(1)}
        {typeof count === "number" && <span className="font-normal text-ink/40 dark:text-cream/40"> ({count})</span>}
      </span>
    </span>
  );
}

/* ================================================================ Reveal */
export function Reveal({ children, delay = 0, y = 24, className = "", scale = false, rotate = false }: { children: ReactNode; delay?: number; y?: number; className?: string; scale?: boolean; rotate?: boolean }) {
  const initial = {
    opacity: 0,
    y,
    ...(scale && { scale: 0.95 }),
    ...(rotate && { rotate: -2 }),
  };
  const animate = {
    opacity: 1,
    y: 0,
    ...(scale && { scale: 1 }),
    ...(rotate && { rotate: 0 }),
  };

  return (
    <motion.div
      initial={initial}
      whileInView={animate}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.55, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* =============================================================== CountUp */
export function CountUp({ to, prefix = "", suffix = "", duration = 1.4 }: { to: number; prefix?: string; suffix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, to, { duration, ease: "easeOut", onUpdate: (v) => setVal(Math.round(v)) });
    return () => controls.stop();
  }, [inView, to, duration]);
  return (
    <span ref={ref}>
      {prefix}
      {val}
      {suffix}
    </span>
  );
}

/* =============================================================== Skeleton */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-ink/8 dark:bg-cream/10 ${className}`} />;
}

export function ProductCardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <Skeleton className="aspect-square w-full rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-3 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <div className="flex items-center justify-between">
          <Skeleton className="h-3 w-1/4" />
          <Skeleton className="h-3 w-1/3" />
        </div>
        <Skeleton className="h-8 w-full rounded-full" />
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="container-x py-10">
      <div className="space-y-6">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-4 w-2/3" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}

/* =============================================================== Spinner */
export function Spinner({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none">
      <circle className="opacity-20" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-90" d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/* ================================================================= Modal */
export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            onClick={(e) => e.stopPropagation()}
            className={`card max-h-[88vh] w-full ${wide ? "max-w-3xl" : "max-w-lg"} overflow-y-auto p-6`}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-xl font-bold">{title}</h3>
              <button onClick={onClose} className="cursor-pointer rounded-full p-1.5 text-ink/50 transition hover:bg-ink/10 dark:text-cream/50 dark:hover:bg-cream/10" aria-label="Close">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ============================================================ EmptyState */
export function EmptyState({ icon = "🌿", title, body, action }: { icon?: string; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-ink/20 py-16 text-center dark:border-cream/20">
      <span className="text-5xl">{icon}</span>
      <h3 className="font-display text-xl font-bold">{title}</h3>
      {body && <p className="max-w-sm text-sm text-ink/60 dark:text-cream/60">{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

/* ================================================================= Price */
export function Price({ value, original, className = "", size = "md" }: { value: number; original?: number; className?: string; size?: "sm" | "md" | "lg" }) {
  const fmt = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: n % 1 ? 2 : 0 })}`;
  const sizes = { sm: "text-sm", md: "text-lg", lg: "text-2xl" };
  return (
    <span className={`inline-flex items-baseline gap-2 ${className}`}>
      <span className={`font-bold ${sizes[size]}`}>{fmt(value)}</span>
      {original !== undefined && original > value && (
        <span className="text-xs text-ink/40 line-through dark:text-cream/40">{fmt(original)}</span>
      )}
    </span>
  );
}

/* ============================================================== StatCard */
export function StatCard({ label, value, icon, sub, tone = "leaf" }: { label: string; value: ReactNode; icon: string; sub?: string; tone?: string }) {
  const iconBg: Record<string, string> = {
    leaf: "bg-gradient-to-br from-leaf to-leaf/80",
    amber: "bg-gradient-to-br from-amber to-amber/80",
    blue: "bg-gradient-to-br from-sky-500 to-sky-500/80",
    red: "bg-gradient-to-br from-red-500 to-red-500/80",
  };
  return (
    <div className="card card-hover group flex items-center gap-3 sm:gap-4 p-4 sm:p-5 transition-all duration-300">
      <span className={`flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-gradient-to-br text-xl sm:text-2xl shadow-md transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 ${iconBg[tone] ?? iconBg.leaf}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wide text-ink/50 dark:text-cream/50">{label}</p>
        <p className="font-display text-xl sm:text-2xl font-bold transition-colors duration-200 group-hover:text-leaf dark:group-hover:text-amber">{value}</p>
        {sub && <p className="text-xs text-ink/45 dark:text-cream/45">{sub}</p>}
      </div>
    </div>
  );
}
