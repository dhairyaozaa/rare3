import { Link } from "react-router-dom";
import { Reveal } from "@/components/ui";

const SHOP_LINKS = [
  { to: "/shop", label: "All products" },
  { to: "/shop?category=plates", label: "Plates" },
  { to: "/shop?category=bowls", label: "Bowls" },
  { to: "/shop?category=containers", label: "Containers" },
  { to: "/shop?category=trays", label: "Trays" },
  { to: "/shop?sort=discount", label: "On sale" },
];

const COMPANY_LINKS = [
  { to: "/about", label: "Our story" },
  { to: "/contact", label: "Contact us" },
  { to: "/orders", label: "Track an order" },
  { to: "/shop", label: "B2B / bulk orders" },
];

export function Footer() {
  return (
    <footer className="mt-16 bg-forest-deep text-cream/80">
      <div className="container-x grid gap-10 py-10 sm:py-14 sm:grid-cols-2 lg:grid-cols-4">
        <Reveal delay={0}>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber font-display text-lg font-black text-forest-deep transition-transform duration-300 hover:rotate-6 hover:scale-110">R</span>
            <span className="font-display text-2xl font-bold text-cream">
              Rare<span className="text-amber">3</span>
            </span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-cream/60">
            Premium compostable tableware made from 100% sugarcane bagasse. Rare by design, renewable by nature — every meal deserves sustainability.
          </p>
          <div className="mt-5 flex gap-2 text-amber">
            {["♻️", "🌍", "🌱"].map((e, i) => (
              <span key={i} className="hover-icon flex h-9 w-9 cursor-default items-center justify-center rounded-full bg-cream/10 text-lg">
                {e}
              </span>
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <h4 className="font-display text-sm font-bold uppercase tracking-widest text-amber">Shop</h4>
          <ul className="mt-4 space-y-2.5 text-sm">
            {SHOP_LINKS.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="link-slide inline-block hover:text-amber">{l.label}</Link>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal delay={0.16}>
          <h4 className="font-display text-sm font-bold uppercase tracking-widest text-amber">Company</h4>
          <ul className="mt-4 space-y-2.5 text-sm">
            {COMPANY_LINKS.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="link-slide inline-block hover:text-amber">{l.label}</Link>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal delay={0.24}>
          <h4 className="font-display text-sm font-bold uppercase tracking-widest text-amber">Get in touch</h4>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex items-center gap-2.5"><span className="hover-icon inline-block">✉️</span> hello@rare3.com</li>
            <li className="flex items-center gap-2.5"><span className="hover-icon inline-block">📍</span> Pune, Maharashtra, India</li>
          </ul>
          <div className="mt-4 rounded-2xl border border-cream/15 bg-cream/5 p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-amber/40 hover:shadow-lift">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber">Bulk & B2B pricing</p>
            <p className="mt-1 text-xs text-cream/60">Wholesale rates for restaurants, cafés and caterers. 60+ moulds, 12 tonnes/day capacity.</p>
          </div>
        </Reveal>
      </div>
      <div className="border-t border-cream/10 py-5">
        <div className="container-x flex flex-col items-center justify-between gap-3 text-xs text-cream/50 sm:flex-row">
          <p>© {new Date().getFullYear()} Rare3. All rights reserved. Every meal deserves sustainability.</p>
          <p>100% sugarcane bagasse · Compostable · Microwave safe</p>
        </div>
      </div>
    </footer>
  );
}
