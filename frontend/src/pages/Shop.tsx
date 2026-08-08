import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

import { catalogApi } from "@/api";
import type { Brand, Category, Product } from "@/api/types";
import { ProductGrid } from "@/components/product/ProductGrid";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Button, EmptyState, Select, Spinner } from "@/components/ui";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useDebounce } from "@/hooks/useDebounce";

const SORTS = [
  { value: "popularity", label: "Popularity" },
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
  { value: "discount", label: "Biggest discount" },
];

export function Shop() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const brand = params.get("brand") ?? "";
  const sort = params.get("sort") ?? "popularity";
  const min = params.get("min") ?? "";
  const max = params.get("max") ?? "";
  const rating = params.get("rating") ?? "";
  const inStock = params.get("in_stock") === "1";
  const onDiscount = params.get("discount_only") === "1";
  const featured = params.get("featured") === "true";
  const trending = params.get("trending") === "true";

  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [cats, setCats] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [qInput, setQInput] = useState(q);
  const debouncedQ = useDebounce(qInput, 350);
  const sentinel = useRef<HTMLDivElement>(null);

  useDocumentTitle(q ? `Search: ${q}` : category ? `${categoryName(cats, category)} — Rare3` : "Shop all", "Shop compostable tableware by Rare3.");

  useEffect(() => {
    catalogApi.categories().then(setCats).catch(() => undefined);
    catalogApi.brands().then(setBrands).catch(() => undefined);
  }, []);

  useEffect(() => {
    const p = new URLSearchParams(params);
    if (debouncedQ) p.set("q", debouncedQ);
    else p.delete("q");
    if (p.get("q") !== params.get("q")) setParams(p, { replace: true });
  }, [debouncedQ]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchPage = async (pageNum: number, append: boolean) => {
    const fn = append ? setLoadingMore : setLoading;
    fn(true);
    try {
      const data = await catalogApi.products({
        q: q || undefined,
        category: category || undefined,
        brand: brand || undefined,
        min_price: min || undefined,
        max_price: max || undefined,
        rating: rating || undefined,
        in_stock: inStock || undefined,
        on_discount: onDiscount || undefined,
        featured: featured || undefined,
        trending: trending || undefined,
        sort,
        page: pageNum,
        page_size: 12,
      });
      setItems((prev) => {
        if (!append) return data.items;
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...data.items.filter((p) => !seen.has(p.id))];
      });
      setTotal(data.total);
      setPage(pageNum);
    } finally {
      fn(false);
    }
  };

  // reset on filter change
  useEffect(() => {
    setItems([]);
    setPage(1);
    void fetchPage(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, category, brand, sort, min, max, rating, inStock, onDiscount, featured, trending]);

  // infinite scroll
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !loading && !loadingMore && items.length < total) {
          void fetchPage(page + 1, true);
        }
      },
      { rootMargin: "400px" },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, loading, loadingMore, items.length, total]);

  const setParam = (key: string, value: string) => {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value);
    else p.delete(key);
    p.delete("page");
    setParams(p);
  };

  const clearFilters = () => setParams(new URLSearchParams());
  const activeFilters = [min, max, rating, inStock, onDiscount, brand, category].filter(Boolean).length;
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  return (
    <div className="container-x py-8">
      <Breadcrumbs items={[{ label: "Shop" }]} />
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">{q ? `Results for “${q}”` : "Shop all"}</h1>
          <p className="mt-1 text-sm text-ink/55 dark:text-cream/55">{total} products</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => setShowMobileFilters(true)} className="lg:hidden">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M1 14h6M9 8h6M17 16h6" />
            </svg>
            Filters {activeFilters > 0 && `(${activeFilters})`}
          </Button>
          <Select value={sort} onChange={(e) => setParam("sort", e.target.value)} className="w-40 sm:w-48">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </Select>
        </div>
      </div>

      {/* Mobile filter drawer */}
      <AnimatePresence>
        {showMobileFilters && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 lg:hidden"
            onClick={() => setShowMobileFilters(false)}
          >
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="absolute inset-y-0 left-0 w-[85vw] max-w-sm overflow-y-auto bg-cream p-6 dark:bg-forest-deep"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-6 flex items-center justify-between">
                <h2 className="font-display text-xl font-bold">Filters</h2>
                <button onClick={() => setShowMobileFilters(false)} className="cursor-pointer rounded-full p-2 hover:bg-ink/10 dark:hover:bg-cream/10">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="label">Search</label>
                  <input value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Search products…" className="input" />
                </div>
                <FilterGroup title="Category">
                  <FilterOption label="All" active={!category} onClick={() => setParam("category", "")} />
                  {cats.flatMap((c) => [c, ...c.children]).map((c) => (
                    <FilterOption key={c.id} label={c.name} active={category === c.slug} onClick={() => setParam("category", c.slug)} />
                  ))}
                </FilterGroup>
                <FilterGroup title="Brand">
                  {brands.map((b) => (
                    <FilterOption key={b.id} label={b.name} active={brand === b.slug} onClick={() => setParam("brand", brand === b.slug ? "" : b.slug)} />
                  ))}
                </FilterGroup>
                <FilterGroup title="Price (₹)">
                  <div className="flex items-center gap-2">
                    <input type="number" min={0} placeholder="Min" value={min} onChange={(e) => setParam("min", e.target.value)} className="input" />
                    <span className="text-ink/40">–</span>
                    <input type="number" min={0} placeholder="Max" value={max} onChange={(e) => setParam("max", e.target.value)} className="input" />
                  </div>
                </FilterGroup>
                <FilterGroup title="Rating">
                  {[4, 3, 2].map((r) => (
                    <FilterOption key={r} label={`${r}★ & up`} active={rating === String(r)} onClick={() => setParam("rating", rating === String(r) ? "" : String(r))} />
                  ))}
                </FilterGroup>
                <FilterGroup title="Availability">
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" checked={inStock} onChange={(e) => setParam("in_stock", e.target.checked ? "1" : "")} className="h-4 w-4 accent-leaf" />
                    In stock only
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" checked={onDiscount} onChange={(e) => setParam("discount_only", e.target.checked ? "1" : "")} className="h-4 w-4 accent-leaf" />
                    On discount
                  </label>
                </FilterGroup>
                {activeFilters > 0 && (
                  <Button variant="outline" onClick={clearFilters} className="w-full">Clear filters ({activeFilters})</Button>
                )}
                <Button onClick={() => setShowMobileFilters(false)} className="w-full">Apply filters</Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-6 grid gap-8 lg:grid-cols-[240px_1fr]">
        {/* sidebar - desktop only */}
        <aside className="hidden space-y-6 lg:sticky lg:top-28 lg:block lg:self-start">
          <div>
            <label className="label">Search</label>
            <input value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Search products…" className="input" />
          </div>

          <FilterGroup title="Category">
            <FilterOption label="All" active={!category} onClick={() => setParam("category", "")} />
            {cats.flatMap((c) => [c, ...c.children]).map((c) => (
              <FilterOption key={c.id} label={c.name} active={category === c.slug} onClick={() => setParam("category", c.slug)} />
            ))}
          </FilterGroup>

          <FilterGroup title="Brand">
            {brands.map((b) => (
              <FilterOption key={b.id} label={b.name} active={brand === b.slug} onClick={() => setParam("brand", brand === b.slug ? "" : b.slug)} />
            ))}
          </FilterGroup>

          <FilterGroup title="Price (₹)">
            <div className="flex items-center gap-2">
              <input type="number" min={0} placeholder="Min" value={min} onChange={(e) => setParam("min", e.target.value)} className="input" />
              <span className="text-ink/40">–</span>
              <input type="number" min={0} placeholder="Max" value={max} onChange={(e) => setParam("max", e.target.value)} className="input" />
            </div>
          </FilterGroup>

          <FilterGroup title="Rating">
            {[4, 3, 2].map((r) => (
              <FilterOption key={r} label={`${r}★ & up`} active={rating === String(r)} onClick={() => setParam("rating", rating === String(r) ? "" : String(r))} />
            ))}
          </FilterGroup>

          <FilterGroup title="Availability">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={inStock} onChange={(e) => setParam("in_stock", e.target.checked ? "1" : "")} className="h-4 w-4 accent-leaf" />
              In stock only
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={onDiscount} onChange={(e) => setParam("discount_only", e.target.checked ? "1" : "")} className="h-4 w-4 accent-leaf" />
              On discount
            </label>
          </FilterGroup>

          {activeFilters > 0 && (
            <Button variant="outline" onClick={clearFilters} className="w-full">Clear filters ({activeFilters})</Button>
          )}
        </aside>

        {/* results */}
        <div>
          {!loading && items.length === 0 ? (
            <EmptyState
              icon="🔍"
              title="Nothing matched"
              body="Try a different search or clear some filters."
              action={<Button onClick={clearFilters}>Clear filters</Button>}
            />
          ) : (
            <>
              <ProductGrid products={items} loading={loading} skeletons={8} />
              <div ref={sentinel} className="flex justify-center py-10">
                {loadingMore && <Spinner className="h-7 w-7 text-leaf" />}
                {!loading && items.length >= total && items.length > 0 && (
                  <p className="text-sm text-ink/45 dark:text-cream/45">You've reached the end — {total} products shown 🌿</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function categoryName(cats: Category[], slug: string): string {
  for (const c of cats) {
    if (c.slug === slug) return c.name;
    const hit = c.children.find((x) => x.slug === slug);
    if (hit) return hit.name;
  }
  return slug;
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-ink/10 p-4 transition-colors duration-300 hover:border-leaf/30 dark:border-cream/10 dark:hover:border-cream/25">
      <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-ink/60 dark:text-cream/60">{title}</h3>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function FilterOption({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`block w-full cursor-pointer rounded-lg px-2 py-1.5 text-left text-sm transition-all duration-200 hover:translate-x-0.5 active:scale-[0.98] ${
        active ? "bg-forest font-semibold text-cream dark:bg-amber dark:text-forest-deep" : "hover:bg-mint dark:hover:bg-cream/10"
      }`}
    >
      {label}
    </button>
  );
}
