import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";

import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

const LINKS = [
  { to: "/admin", label: "Dashboard", icon: "📊", end: true },
  { to: "/admin/products", label: "Products", icon: "🍽️" },
  { to: "/admin/orders", label: "Orders", icon: "📦" },
  { to: "/admin/categories", label: "Categories", icon: "🗂️" },
  { to: "/admin/coupons", label: "Coupons", icon: "🎟️" },
  { to: "/admin/users", label: "Customers", icon: "👥" },
  { to: "/admin/reviews", label: "Reviews", icon: "⭐" },
];

// Stagger animation variants for sidebar items
const sidebarContainerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      staggerChildren: 0.03,
      staggerDirection: -1,
    },
  },
};

const sidebarItemVariants = {
  hidden: { opacity: 0, x: -20, scale: 0.95 },
  show: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: {
      type: "spring",
      damping: 20,
      stiffness: 300,
    },
  },
  exit: { opacity: 0, x: -20, scale: 0.95 },
};

// Hamburger menu animation variants
const menuVariants = {
  closed: { rotate: 0 },
  open: { rotate: 90 },
};

// Close button rotation
const closeVariants = {
  closed: { rotate: 0 },
  open: { rotate: 180 },
};

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { count } = useCart();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const SidebarContent = ({ onNavigate, isMobile = false }: { onNavigate?: () => void; isMobile?: boolean }) => (
    <>
      <motion.div
        className="flex items-center gap-2.5 px-5 py-5"
        initial={isMobile ? { opacity: 0, y: -20 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
      >
        <motion.span
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber font-display text-lg font-black text-forest-deep"
          whileHover={{ scale: 1.1, rotate: 5 }}
          whileTap={{ scale: 0.95 }}
        >
          R
        </motion.span>
        <div>
          <p className="font-display text-lg font-bold leading-none">Rare3</p>
          <p className="text-[10px] font-bold uppercase tracking-widest text-amber">Admin panel</p>
        </div>
      </motion.div>

      <motion.nav
        className="mt-2 flex-1 space-y-1 px-3"
        variants={isMobile ? sidebarContainerVariants : undefined}
        initial={isMobile ? "hidden" : undefined}
        animate={isMobile ? "show" : undefined}
        exit={isMobile ? "exit" : undefined}
      >
        {LINKS.map((l) => (
          <motion.div key={l.to} variants={isMobile ? sidebarItemVariants : undefined}>
            <NavLink
              to={l.to}
              end={l.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-amber text-forest-deep shadow-lg shadow-amber/20"
                    : "text-cream/75 hover:bg-cream/10 hover:text-cream hover:translate-x-1"
                }`
              }
            >
              <motion.span
                className="text-base"
                whileHover={{ scale: 1.2, rotate: -10 }}
                transition={{ type: "spring", stiffness: 400, damping: 15 }}
              >
                {l.icon}
              </motion.span>
              <span className="flex-1">{l.label}</span>
              {l.to === "/admin/orders" && count > 0 && (
                <motion.span
                  className="rounded-full bg-cream/20 px-1.5 text-[10px] font-bold"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 500, damping: 20, delay: 0.3 }}
                >
                  {count}
                </motion.span>
              )}
            </NavLink>
          </motion.div>
        ))}
      </motion.nav>

      <motion.div
        className="border-t border-cream/10 p-4"
        initial={isMobile ? { opacity: 0, y: 20 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.4 }}
      >
        <div className="flex items-center gap-3">
          <motion.div
            className="flex h-8 w-8 items-center justify-center rounded-full bg-leaf text-xs font-bold text-cream"
            whileHover={{ scale: 1.1 }}
          >
            {user?.full_name?.slice(0, 1).toUpperCase()}
          </motion.div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold">{user?.full_name}</p>
            <p className="truncate text-[11px] text-cream/50">{user?.email}</p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <motion.button
            onClick={() => { onNavigate?.(); navigate("/"); }}
            className="flex-1 cursor-pointer rounded-lg bg-cream/10 px-2 py-1.5 text-xs font-semibold transition-colors hover:bg-cream/20"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            View store
          </motion.button>
          <motion.button
            onClick={async () => {
              onNavigate?.();
              await logout();
              navigate("/login");
            }}
            className="flex-1 cursor-pointer rounded-lg bg-cream/10 px-2 py-1.5 text-xs font-semibold transition-colors hover:bg-red-500/30"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            Sign out
          </motion.button>
        </div>
      </motion.div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-cream dark:bg-forest-deep">
      {/* Desktop sidebar */}
      <motion.aside
        className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col bg-forest-deep text-cream lg:flex"
        initial={{ x: -60, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
      >
        <SidebarContent />
      </motion.aside>

      {/* Mobile sidebar overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <motion.aside
              initial={{ x: "-100%", opacity: 0.5 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: "-100%", opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              onClick={(e) => e.stopPropagation()}
              className="fixed inset-y-0 left-0 z-[55] flex w-[85vw] max-w-sm flex-col border-r border-cream/10 bg-forest-deep shadow-2xl shadow-black/30 text-cream"
            >
              <div className="flex items-center justify-between px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <motion.span
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber font-display text-lg font-black text-forest-deep"
                    whileHover={{ rotate: 10, scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                  >
                    R
                  </motion.span>
                  <div>
                    <p className="font-display text-lg font-bold leading-none">Rare3</p>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-amber">Admin panel</p>
                  </div>
                </div>
                <motion.button
                  onClick={() => setSidebarOpen(false)}
                  className="cursor-pointer rounded-full p-2 text-cream/70 transition-colors hover:bg-cream/10 hover:text-cream"
                  aria-label="Close sidebar"
                  variants={closeVariants}
                  initial="closed"
                  animate="open"
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
                </motion.button>
              </div>
              <SidebarContent onNavigate={() => setSidebarOpen(false)} isMobile />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* main content */}
      <main className="flex-1 lg:ml-60">
        {/* Mobile header bar */}
        <motion.div
          className="sticky top-0 z-30 flex items-center gap-3 border-b border-ink/10 bg-cream/95 px-4 py-3 backdrop-blur-md dark:border-cream/10 dark:bg-forest-deep/95 lg:hidden"
          initial={{ y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        >
          <motion.button
            onClick={() => setSidebarOpen(true)}
            className="cursor-pointer rounded-lg p-2 text-forest-deep transition-colors hover:bg-ink/10 dark:text-cream dark:hover:bg-cream/10"
            aria-label="Open sidebar"
            variants={menuVariants}
            animate={sidebarOpen ? "open" : "closed"}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
          </motion.button>
          <motion.span
            className="font-display text-lg font-bold"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
          >
            Rare3 <span className="text-amber">Admin</span>
          </motion.span>
        </motion.div>
        <div className="p-3 sm:p-4 md:p-6 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
