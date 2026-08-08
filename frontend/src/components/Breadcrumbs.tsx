import { Link } from "react-router-dom";

export function Breadcrumbs({ items }: { items: Array<{ label: string; to?: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-ink/55 dark:text-cream/55">
      <Link to="/" className="transition hover:text-leaf dark:hover:text-amber">
        Home
      </Link>
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1.5">
          <span className="text-ink/30 dark:text-cream/30">/</span>
          {item.to ? (
            <Link to={item.to} className="transition hover:text-leaf dark:hover:text-amber">
              {item.label}
            </Link>
          ) : (
            <span className="font-semibold text-ink/80 dark:text-cream/80">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
