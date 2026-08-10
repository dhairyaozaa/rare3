import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link, NavLink, useNavigate } from "react-router-dom";

import { catalogApi } from "@/api";
import { assetUrl } from "@/api/client";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useTheme } from "@/context/ThemeContext";
import { useDebounce } from "@/hooks/useDebounce";
import type { Category, Product } from "@/api/types";

const navLink = ({ isActive }: { isActive: boolean }) =>
  `nav-underline rounded-full px-3 py-1.5 text-sm font-medium transition ${isActive ? "bg-cream/15 text-amber" : "text-cream/85 hover:bg-cream/10 hover:text-cream"}`;

export function Navbar() {
  const { user, logout, isAdmin } = useAuth();
  const { count } = useCart();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const debounced = useDebounce(q, 250);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (debounced.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    catalogApi.suggest(debounced.trim()).then(setSuggestions).catch(() => setSuggestions([]));
  }, [debounced]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setShowSuggest(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim()) navigate(`/shop?q=${encodeURIComponent(q.trim())}`);
    setShowSuggest(false);
  };

  const onLogout = async () => {
    setUserMenu(false);
    await logout();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-50">
      {/* announcement marquee */}
      <div className="overflow-hidden bg-forest-deep py-1.5 text-[11px] font-medium tracking-wide text-mint/90">
        <div className="animate-marquee flex w-max">
          {Array.from({ length: 4 }).map((_, i) => (
            <span key={i} className="px-8">🌱 Compostable tableware, made from 100% sugarcane bagasse — free shipping over ₹1,999</span>
          ))}
        </div>
      </div>

      {/* main bar */}
      <div className="bg-forest shadow-lg shadow-forest-deep/30">
        <div className="container-x flex h-16 items-center gap-2 sm:h-16 sm:gap-6">
          {/* logo */}
          <Link to="/" className="group flex shrink-0 items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber font-display text-lg font-black text-forest-deep transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">R</span>
            <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-cream transition-colors duration-300 group-hover:text-white">
              Rare<span className="text-amber">3</span>
            </span>
          </Link>

          {/* search */}
          <div ref={searchRef} className="relative hidden flex-1 md:block">
            <form onSubmit={submitSearch}>
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setShowSuggest(true);
                }}
                onFocus={() => setShowSuggest(true)}
                name="q"
                placeholder="Search plates, bowls, containers…"
                className="w-full rounded-full bg-cream/95 py-3 pl-11 pr-4 text-base text-ink placeholder:text-ink/45 transition-all duration-300 focus:scale-[1.01] focus:outline-none focus:ring-2 focus:ring-amber"
              />
              <svg className="absolute left-4 top-3 text-ink/40" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
              </svg>
            </form>
            <AnimatePresence>
              {showSuggest && suggestions.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="absolute top-full z-50 mt-2 w-full overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-lift dark:border-cream/10 dark:bg-forest"
                >
                  {suggestions.map((p) => (
                    <Link
                      key={p.id}
                      to={`/product/${p.slug}`}
                      onClick={() => {
                        setShowSuggest(false);
                        setQ("");
                      }}
                      className="flex items-center gap-3 px-4 py-3 transition hover:bg-mint dark:hover:bg-cream/10"
                    >
                      <img src={assetUrl(p.primary_image) ?? ""} alt="" className="h-12 w-12 rounded-lg object-cover" />
                      <span className="flex-1 text-sm font-medium">{p.name}</span>
                      <span className="text-sm font-bold text-forest dark:text-amber">₹{p.final_price.toLocaleString("en-IN")}</span>
                    </Link>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* actions */}
          <nav className="ml-auto flex items-center gap-1 sm:gap-2">
            <button onClick={toggle} className="cursor-pointer rounded-full p-2.5 text-cream/85 transition hover:bg-cream/10 hover:animate-wiggle active:scale-90" aria-label="Toggle theme">
              {theme === "light" ? (
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" /></svg>
              ) : (
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4l1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4l1.4-1.4" /></svg>
              )}
            </button>

            <Link to="/cart" className="relative cursor-pointer rounded-full p-2.5 text-cream/85 transition hover:bg-cream/10 hover:animate-wiggle active:scale-90" aria-label="Cart">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" /><path d="M1 1h4l2.68 13.39a2 2 0 002 1.61h9.72a2 2 0 002-1.61L23 6H6" /></svg>
              {count > 0 && (
                <motion.span
                  key={count}
                  initial={{ scale: 0.5 }}
                  animate={{ scale: 1 }}
                  className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber px-1 text-[11px] font-bold text-forest-deep"
                >
                  {count}
                </motion.span>
              )}
            </Link>

            {user ? (
              <div className="relative">
                <button onClick={() => setUserMenu((v) => !v)} className="flex cursor-pointer items-center gap-2 rounded-full p-1.5 pl-2 text-cream/90 transition hover:bg-cream/10">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber text-xs font-bold text-forest-deep">
                    {user.full_name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden text-sm font-medium lg:block">{user.full_name.split(" ")[0]}</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6" /></svg>
                </button>
                <AnimatePresence>
                  {userMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-ink/10 bg-white p-1.5 shadow-lift dark:border-cream/10 dark:bg-forest"
                    >
                      {[
                        { to: "/account", label: "My account" },
                        { to: "/orders", label: "My orders" },
                        { to: "/wishlist", label: "Wishlist" },
                        ...(isAdmin ? [{ to: "/admin", label: "Admin panel" }] : []),
                      ].map((l) => (
                        <Link key={l.to} to={l.to} onClick={() => setUserMenu(false)} className="block rounded-xl px-3 py-2.5 text-sm transition hover:translate-x-0.5 hover:bg-mint dark:hover:bg-cream/10">
                          {l.label}
                        </Link>
                      ))}
                      <button onClick={onLogout} className="mt-1 block w-full cursor-pointer rounded-xl px-3 py-2.5 text-left text-sm text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10">
                        Sign out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <Link to="/login" className="cursor-pointer rounded-full border border-cream/30 px-4 py-2.5 text-sm font-semibold text-cream transition hover:bg-cream hover:text-forest-deep">
                Sign in
              </Link>
            )}

            <button onClick={() => setMenuOpen(true)} className="cursor-pointer rounded-full p-2.5 text-cream/85 transition hover:bg-cream/10 active:scale-90 md:hidden" aria-label="Menu">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
            </button>
          </nav>
        </div>

        {/* category strip */}
        <div className="hidden border-t border-cream/10 md:block">
          <div className="container-x flex items-center gap-1 overflow-x-auto py-1.5">
            <CategoryLinks />
          </div>
        </div>
      </div>

      {/* mobile drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] bg-black/50" onClick={() => setMenuOpen(false)}>
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 260 }}
              onClick={(e) => e.stopPropagation()}
              className="fixed inset-y-0 left-0 z-[85] flex w-[85vw] min-w-[280px] max-w-sm flex-col bg-cream p-6 dark:bg-forest-deep"
            >
              <div className="mb-6 flex items-center justify-between">
                <span className="font-display text-2xl font-bold">
                  Rare<span className="text-amber">3</span>
                </span>
                <button onClick={() => setMenuOpen(false)} className="cursor-pointer rounded-full p-2.5 hover:bg-ink/10 dark:hover:bg-cream/10" aria-label="Close">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                </button>
              </div>
              <form onSubmit={(e) => { submitSearch(e); setMenuOpen(false); }} className="mb-5">
                <input value={q} name="q" onChange={(e) => setQ(e.target.value)} placeholder="Search products…" className="input" />
              </form>
              <nav className="flex flex-col gap-1">
                <MobileLink to="/" onClick={() => setMenuOpen(false)}>Home</MobileLink>
                <MobileLink to="/shop" onClick={() => setMenuOpen(false)}>Shop all</MobileLink>
                <MobileLink to="/about" onClick={() => setMenuOpen(false)}>About</MobileLink>
                <MobileLink to="/contact" onClick={() => setMenuOpen(false)}>Contact</MobileLink>
                {user ? (
                  <>
                    <MobileLink to="/account" onClick={() => setMenuOpen(false)}>My account</MobileLink>
                    <MobileLink to="/orders" onClick={() => setMenuOpen(false)}>My orders</MobileLink>
                    <MobileLink to="/wishlist" onClick={() => setMenuOpen(false)}>Wishlist</MobileLink>
                    {isAdmin && <MobileLink to="/admin" onClick={() => setMenuOpen(false)}>Admin panel</MobileLink>}
                    <button onClick={onLogout} className="mt-2 cursor-pointer rounded-xl px-3 py-3 text-left text-sm font-semibold text-red-600 dark:text-red-400">Sign out</button>
                  </>
                ) : (
                  <MobileLink to="/login" onClick={() => setMenuOpen(false)}>Sign in</MobileLink>
                )}
              </nav>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function CategoryLinks() {
  const [cats, setCats] = useState<Category[]>([]);
  useEffect(() => {
    catalogApi.categories().then(setCats).catch(() => setCats([]));
  }, []);
  return (
    <>
      <NavLink to="/shop" className={navLink}>All products</NavLink>
      {cats.map((c) => (
        <NavLink key={c.id} to={`/shop?category=${c.slug}`} className={navLink}>
          {c.name}
        </NavLink>
      ))}
      <NavLink to="/about" className={navLink}>Our story</NavLink>
    </>
  );
}

function MobileLink({ to, children, onClick }: { to: string; children: React.ReactNode; onClick?: () => void }) {
  return (
    <NavLink to={to} onClick={onClick} className={({ isActive }) => `rounded-xl px-4 py-4 text-base font-semibold transition ${isActive ? "bg-forest text-cream dark:bg-cream dark:text-forest-deep" : "hover:bg-ink/5 dark:hover:bg-cream/10"}`}>
      {children}
    </NavLink>
  );
}
