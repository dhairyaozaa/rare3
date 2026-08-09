import { useEffect, useState } from "react";
import { motion, type Variants } from "framer-motion";
import { Link } from "react-router-dom";

import { catalogApi } from "@/api";
import type { Category, HomeProducts } from "@/api/types";
import { ProductGrid } from "@/components/product/ProductGrid";
import { ProductImage } from "@/components/product/ProductCard";
import { Button, CountUp, EmptyState, Input, Reveal } from "@/components/ui";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useToast } from "@/context/ToastContext";

const CATEGORY_ICONS: Record<string, string> = {
  plates: "🍽️",
  bowls: "🥣",
  containers: "📦",
  clamshells: "🍱",
  "dip-cups": "🥫",
  trays: "🍢",
  "meal-trays": "🥡",
  "glasses-lids": "🥤",
};

const USPS = [
  { icon: "♻️", title: "100% bagasse", body: "Pure sugarcane pulp — no fillers, no compromise. Meets strict food-grade standards." },
  { icon: "⏳", title: "6× longer shelf life", body: "90%-dried pulp process keeps products fungus-free far longer than wet-pulp rivals." },
  { icon: "🛡️", title: "Oil & water barrier", body: "Food-safe protectives hold hot meals and liquids for hours without leaking." },
  { icon: "🌍", title: "Compostable by design", body: "Returns to the earth naturally — industrial or home compost, no landfill guilt." },
];

const MARQUEE_WORDS = [
  "Compostable",
  "100% sugarcane bagasse",
  "Microwave safe",
  "Oil & water resistant",
  "Home & industrial compost",
  "60+ designs",
  "12 t/day capacity",
];

const HERO_STATS = [
  { to: 60, suffix: "+", label: "moulds & designs" },
  { to: 12, suffix: " t/day", label: "production" },
  { to: 30, suffix: "+", label: "countries served" },
];

const heroStagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.12, delayChildren: 0.08 } },
};
const heroItem: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: "easeOut" } },
};

export function Home() {
  useDocumentTitle("", "Premium compostable tableware made from 100% sugarcane bagasse.");
  const [home, setHome] = useState<HomeProducts | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    Promise.all([catalogApi.home(), catalogApi.categories()])
      .then(([h, c]) => {
        setHome(h);
        setCategories(c);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <Hero home={home} />

      {/* USP strip */}
      <section className="container-x mt-4 sm:mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {USPS.map((u, i) => (
          <motion.div
            key={u.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}            className="card group flex items-start gap-3 p-4 sm:p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lift"
          >
            <span className="text-3xl sm:text-2xl transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-125">{u.icon}</span>
            <div className="min-w-0 flex-1">
              <h3 className="text-base sm:text-sm font-bold leading-snug">{u.title}</h3>
              <p className="mt-1 text-sm sm:text-xs leading-relaxed text-ink/70 dark:text-cream/70 line-clamp-3">{u.body}</p>
            </div>
          </motion.div>
        ))}
      </section>

      {/* marquee band */}
      <section className="mt-8 sm:mt-10 overflow-hidden border-y border-leaf/20 bg-mint/70 py-2.5 sm:py-3 dark:border-cream/10 dark:bg-forest">
        <div className="animate-marquee flex w-max">
          {[...MARQUEE_WORDS, ...MARQUEE_WORDS].map((t, i) => (
            <span key={i} className="flex items-center gap-2 px-4 text-[10px] font-bold uppercase tracking-[0.2em] sm:gap-3 sm:px-6 sm:text-xs sm:tracking-[0.3em] text-leaf/80 dark:text-mint/60">
              {t} <span className="text-amber">✦</span>
            </span>
          ))}
        </div>
      </section>

      {/* categories */}
      <section className="container-x mt-14">
        <SectionHeader title="Shop by category" sub="Everything your table needs, nothing the planet doesn't." to="/shop" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((c, i) =>
            c.children.length === 0 ? (
              <CategoryTile key={c.id} cat={c} i={i} />
            ) : (
              c.children.map((child) => <CategoryTile key={child.id} cat={child} i={i} />)
            ),
          )}
        </div>
      </section>

      {/* featured */}
      <section className="container-x mt-12 sm:mt-16">
        <SectionHeader title="Featured picks" sub="Our highest-rated, most-loved tableware." to="/shop?featured=true" />
        <ProductGrid products={home?.featured ?? []} loading={loading} skeletons={4} />
      </section>

      {/* promo banner */}
      <section className="container-x mt-12 sm:mt-16">
        <div className="relative overflow-hidden rounded-2xl bg-forest px-4 py-8 text-center text-cream shadow-lift sm:rounded-3xl sm:px-6 sm:py-12 md:px-12">
          <div className="animate-pulse-soft pointer-events-none absolute -left-16 -top-16 h-40 w-40 rounded-full bg-leaf/40 blur-3xl sm:h-56 sm:w-56" />
          <div className="animate-pulse-soft pointer-events-none absolute -bottom-16 -right-10 h-48 w-48 rounded-full bg-amber/25 blur-3xl sm:-bottom-20 sm:h-64 sm:w-64" style={{ animationDelay: "2.5s" }} />
          <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber sm:text-xs sm:tracking-[0.25em]">New here?</p>
            <h2 className="mx-auto mt-2 max-w-xl font-display text-xl font-bold sm:text-2xl md:text-3xl lg:text-4xl">Get 10% off your first order</h2>
            <p className="mx-auto mt-3 max-w-md text-xs sm:text-sm text-cream/70">
              Use code <span className="rounded-md bg-cream/15 px-1.5 py-0.5 font-mono font-bold text-amber transition-colors duration-300 hover:bg-amber hover:text-forest-deep sm:rounded-lg sm:px-2">WELCOME10</span> at checkout — min. order ₹999.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 sm:mt-6 sm:gap-3">
              <Link to="/shop"><Button variant="amber" className="text-sm">Shop the range</Button></Link>
              <Link to="/shop?sort=discount"><Button variant="outline" className="border-cream/40 text-cream text-sm hover:bg-cream hover:text-forest-deep">Today's deals</Button></Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* trending */}
      <section className="container-x mt-12 sm:mt-16">
        <SectionHeader title="Trending now" sub="What the kitchens and cafés are ordering this month." to="/shop?trending=true" />
        <ProductGrid products={home?.trending ?? []} loading={loading} skeletons={4} />
      </section>

      {/* sustainability */}
      <section className="container-x mt-12 sm:mt-16">
        <div className="grid items-center gap-6 rounded-2xl border border-leaf/20 bg-gradient-to-br from-mint to-sand p-5 dark:from-forest dark:to-forest-deep sm:gap-8 sm:rounded-3xl sm:p-8 md:p-10 lg:grid-cols-2 lg:gap-10">
          <Reveal>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-leaf sm:text-xs sm:tracking-[0.25em] dark:text-amber">Our mission</p>
            <h2 className="mt-2 font-display text-xl font-bold leading-tight sm:text-2xl md:text-3xl lg:text-4xl">
              Waste that's too good to waste.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink/70 sm:mt-4 dark:text-cream/70">
              Every tonne of sugarcane bagasse is a tonne rescued from the furnace. We turn the harvest's leftovers into
              tableware strong enough for a fine-dining kitchen and gentle enough for the compost pile — with
              12 tonnes of daily production capacity and 60+ moulds at our fingertips.
            </p>
            <ul className="mt-4 grid grid-cols-1 gap-2 sm:mt-6 sm:grid-cols-2 sm:gap-3">
              {["Microwave & fridge safe", "Uniform hydro-pneumatic trimming", "Weight tolerance ±2 g", "Exported to 30+ countries"].map((f) => (
                <li key={f} className="flex items-center gap-2 text-xs sm:text-sm font-medium">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-leaf text-[8px] text-cream sm:h-5 sm:w-5 sm:text-[10px] transition-transform duration-300 hover:scale-125">✓</span>
                  {f}
                </li>
              ))}
            </ul>
            <Link to="/about" className="mt-4 inline-block sm:mt-6"><Button variant="primary" className="text-sm">Read our story</Button></Link>
          </Reveal>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 md:gap-4">
            {(home?.bestsellers.slice(0, 4) ?? []).map((p, i) => (
              <Link
                key={p.id}
                to={`/product/${p.slug}`}
                className={`card group overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-lift ${i % 3 === 0 ? "sm:translate-y-4" : ""}`}
              >
                <div className="aspect-square overflow-hidden">
                  <ProductImage product={p} className="h-full w-full transition-transform duration-500 group-hover:scale-110" />
                </div>
                <div className="p-2 sm:p-3">
                  <p className="truncate text-[11px] sm:text-xs font-semibold">{p.name}</p>
                  <p className="text-xs sm:text-sm font-bold text-leaf dark:text-amber">₹{p.final_price.toLocaleString("en-IN")}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* new arrivals */}
      <section className="container-x mt-12 sm:mt-16">
        <SectionHeader title="New arrivals" sub="Fresh from the mould." to="/shop?sort=newest" />
        <ProductGrid products={home?.new_arrivals ?? []} loading={loading} skeletons={4} />
      </section>

      {/* newsletter */}
      <section className="container-x mt-12 sm:mt-16">
        <div className="card card-hover mx-auto max-w-2xl p-5 text-center sm:p-8">
          <span className="hover-icon inline-block text-2xl sm:text-3xl">💌</span>
          <h2 className="mt-2 font-display text-lg font-bold sm:text-xl md:text-2xl">Stay in the loop</h2>
          <p className="mt-1 text-xs sm:text-sm text-ink/60 dark:text-cream/60">Product drops, seasonal collections and B2B offers — no spam, ever.</p>
          <form
            className="mx-auto mt-4 flex max-w-md flex-col gap-2 sm:mt-5 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (email.includes("@")) {
                toast("Thanks for subscribing!", "success");
                setEmail("");
              }
            }}
          >
            <Input type="email" name="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="text-sm" />
            <Button type="submit" className="text-sm">Subscribe</Button>
          </form>
        </div>
      </section>

      {!loading && !home?.featured.length && (
        <div className="container-x mt-16">
          <EmptyState title="No products yet" body="The catalog is empty — add your first products and categories from the admin panel." />
        </div>
      )}
    </div>
  );
}

function SectionHeader({ title, sub, to }: { title: string; sub?: string; to?: string }) {
  return (
    <Reveal className="mb-4 flex items-end justify-between gap-4 sm:mb-6">
      <div className="min-w-0">
        <h2 className="section-title">{title}</h2>
        {sub && <p className="mt-1 text-xs text-ink/55 sm:text-sm dark:text-cream/55">{sub}</p>}
      </div>
      {to && (
        <Link to={to} className="link-underline shrink-0 text-xs font-semibold text-leaf sm:text-sm dark:text-amber">
          View all →
        </Link>
      )}
    </Reveal>
  );
}

function CategoryTile({ cat, i }: { cat: Category; i: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: Math.min(i * 0.05, 0.3) }}>
      <Link
        to={`/shop?category=${cat.slug}`}
        className="card group flex flex-col items-center gap-2 overflow-hidden p-3 sm:gap-3 sm:p-5 transition-all duration-300 hover:-translate-y-1 hover:border-amber/40 hover:shadow-lift"
      >
        <span className="text-2xl sm:text-3xl md:text-4xl transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-125">
          {CATEGORY_ICONS[cat.slug] ?? "🌿"}
        </span>
        <div className="text-center">
          <h3 className="font-display text-sm font-bold sm:text-base md:text-lg">{cat.name}</h3>
          <p className="mt-0.5 line-clamp-2 text-[11px] sm:text-xs text-ink/55 dark:text-cream/55">{cat.description}</p>
        </div>
      </Link>
    </motion.div>
  );
}

function Hero({ home }: { home: HomeProducts | null }) {
  const heroProduct = home?.featured[0];
  const leaves = [
    { cls: "left-[6%] top-[16%] text-3xl", delay: "0s" },
    { cls: "left-[88%] top-[12%] text-2xl", delay: "1.6s" },
    { cls: "left-[72%] bottom-[14%] text-xl", delay: "3s" },
    { cls: "left-[12%] bottom-[10%] text-2xl", delay: "2.2s" },
  ];
  return (
    <section className="relative overflow-hidden bg-forest text-cream">
      <div className="pointer-events-none absolute inset-0 opacity-40" style={{ background: "radial-gradient(600px 300px at 80% 20%, rgba(217,164,65,0.35), transparent), radial-gradient(500px 400px at 10% 90%, rgba(47,107,63,0.8), transparent)" }} />
      {/* floating leaves */}
      {leaves.map((l, i) => (
        <span key={i} className={`animate-float pointer-events-none absolute select-none text-cream/15 ${l.cls}`} style={{ animationDelay: l.delay }}>🍃</span>
      ))}

      <div className="container-x relative grid items-center gap-6 py-8 sm:gap-10 sm:py-16 md:py-20 lg:grid-cols-2">
        <motion.div variants={heroStagger} initial="hidden" animate="show">
          <motion.p variants={heroItem} className="inline-flex items-center gap-1.5 rounded-full border border-amber/40 bg-amber/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-amber sm:gap-2 sm:px-3 sm:text-xs">
            <span className="h-1 w-1 animate-pulse rounded-full bg-amber sm:h-1.5 sm:w-1.5" /> 100% sugarcane bagasse
          </motion.p>
          <motion.h1 variants={heroItem} className="mt-3 font-display text-2xl font-black leading-[1.1] sm:mt-4 sm:text-4xl md:text-5xl lg:text-6xl">
            Tableware that's <span className="text-amber">rare</span> — and renewable.
          </motion.h1>
          <motion.p variants={heroItem} className="mt-3 max-w-lg text-xs leading-relaxed text-cream/75 sm:mt-4 sm:text-sm md:text-base">
            Strong, elegant plates, bowls, containers and trays pressed from pure sugarcane pulp.
            Compostable at end of life, beautiful at every meal in between.
          </motion.p>
          <motion.div variants={heroItem} className="mt-5 flex flex-wrap gap-3 sm:mt-8 sm:gap-3">
            <Link to="/shop"><Button variant="amber" className="px-5 py-2.5 text-sm sm:px-7 sm:py-3 sm:text-base">Shop the collection</Button></Link>
            <Link to="/about"><Button variant="outline" className="border-cream/40 text-cream text-sm hover:bg-cream hover:text-forest-deep">Why Rare3</Button></Link>
          </motion.div>
          <motion.div variants={heroItem} className="mt-6 flex gap-6 text-center sm:mt-10 sm:gap-8">
            {HERO_STATS.map((s) => (
              <div key={s.label}>
                <p className="font-display text-xl font-bold text-amber sm:text-xl md:text-2xl">
                  <CountUp to={s.to} suffix={s.suffix} />
                </p>
                <p className="text-xs uppercase tracking-wide text-cream/65 sm:text-xs">{s.label}</p>
              </div>
            ))}
          </motion.div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="relative mx-auto w-full max-w-sm sm:max-w-md"
        >
          <div className="animate-float-slow">
            <div className="aspect-square overflow-hidden rounded-[2rem] border-4 border-cream/15 shadow-2xl sm:rounded-[2.5rem]">
              {heroProduct ? (
                <ProductImage product={heroProduct} eager className="h-full w-full transition-transform duration-700 hover:scale-105" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-leaf to-forest-deep">
                  <span className="text-7xl">🍃</span>
                </div>
              )}
            </div>
          </div>
          <div className="absolute -bottom-2 -left-2 rounded-xl bg-amber px-3 py-2 text-forest-deep shadow-lift transition-all duration-300 hover:-rotate-2 hover:scale-105 hover:shadow-glow sm:-bottom-4 sm:-left-4 sm:rounded-2xl sm:px-4 sm:py-3">
            <p className="font-display text-sm font-bold leading-none sm:text-base md:text-lg">100% compostable</p>
            <p className="text-[9px] font-semibold sm:text-[10px] md:text-[11px]">Industrial & home</p>
          </div>
          <div className="absolute -right-1 -top-1 rotate-3 rounded-xl bg-cream px-2 py-1.5 text-forest-deep shadow-lift transition-all duration-300 hover:rotate-0 hover:scale-105 hover:shadow-glow sm:-right-3 sm:-top-3 sm:rounded-2xl sm:px-4 sm:py-2">
            <p className="font-display text-[10px] font-bold sm:text-xs md:text-sm">Microwave safe</p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
