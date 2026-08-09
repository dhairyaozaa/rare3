import { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";

import type { Product } from "@/api/types";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import { Badge, Rating } from "@/components/ui";
import { wishlistApi } from "@/api";
import { assetUrl, errorMessage } from "@/api/client";

export function ProductImage({ product, className = "", eager = false }: { product: { name: string; primary_image?: string | null; image?: string | null }; className?: string; eager?: boolean }) {
  const [err, setErr] = useState(false);
  const src = assetUrl(product.primary_image ?? product.image);
  if (err || !src) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-mint to-sand dark:from-forest dark:to-forest-deep ${className}`}>
        <span className="font-display text-3xl font-bold text-leaf/40 dark:text-mint/30">{product.name.slice(0, 1)}</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={product.name}
      loading={eager ? "eager" : "lazy"}
      onError={() => setErr(true)}
      className={`object-cover ${className}`}
    />
  );
}

export function WishlistButton({ product, className = "" }: { product: Product; className?: string }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [active, setActive] = useState(false);

  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast("Sign in to save items to your wishlist", "info");
      return;
    }
    try {
      if (active) {
        await wishlistApi.remove(product.id);
        setActive(false);
        toast("Removed from wishlist", "info");
      } else {
        await wishlistApi.add(product.id);
        setActive(true);
        toast("Saved to wishlist", "success");
      }
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  };

  return (
    <button
      onClick={toggle}
      aria-label="Toggle wishlist"
      className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full shadow-card backdrop-blur transition-all hover:scale-110 active:scale-95 ${
        active ? "bg-red-600 text-white" : "bg-white/90 text-ink/50 hover:text-red-600 dark:bg-forest-deep/90 dark:text-cream/60"
      } ${className}`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
        <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
      </svg>
    </button>
  );
}

export function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const { add } = useCart();
  const { toast } = useToast();
  const [adding, setAdding] = useState(false);
  const discount = product.discount_percent > 0;
  const low = product.is_in_stock && product.stock <= product.low_stock_threshold;

  const quickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (adding) return;
    if (!product.is_in_stock) return;
    setAdding(true);
    try {
      await add(product.id, 1);
      toast("Added to cart!", "success");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setAdding(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.4) }}
      className="group relative"
    >
      <Link
        to={`/product/${product.slug}`}
        onClick={() => window.scrollTo({ top: 0 })}
        className="card card-hover block overflow-hidden transition-all duration-300"
      >
        <div className="relative aspect-square overflow-hidden bg-mint dark:bg-forest">
          <ProductImage product={product} className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-110" />
          {/* shine sweep */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-1/2 -translate-x-[150%] -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-[320%]" />
          {/* gradient overlay on hover */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
          <div className="absolute left-3 top-3 flex flex-col gap-1.5">
            {discount && <Badge tone="amber">-{product.discount_percent}%</Badge>}
            {product.is_bestseller && <Badge tone="green">Best seller</Badge>}
          </div>
          <WishlistButton product={product} className="absolute right-3 top-3 opacity-0 transition-all duration-300 group-hover:opacity-100 group-hover:translate-y-0 translate-y-1" />
          {product.is_in_stock && (
            <button
              onClick={quickAdd}
              disabled={adding}
              aria-label="Quick add to cart"
              className="absolute inset-x-3 bottom-3 translate-y-3 cursor-pointer rounded-full bg-forest/90 py-2.5 text-xs font-bold text-cream opacity-0 shadow-lift backdrop-blur-sm transition-all duration-300 hover:bg-forest hover:shadow-glow group-hover:translate-y-0 group-hover:opacity-100 dark:bg-cream/95 dark:text-forest-deep dark:hover:bg-cream"
            >
              {adding ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" fill="currentColor" />
                  </svg>
                  Adding…
                </span>
              ) : "Quick add +"}
            </button>
          )}
          {!product.is_in_stock && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-[3px] dark:bg-forest-deep/70">
              <Badge tone="red">Out of stock</Badge>
            </div>
          )}
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-leaf/70 dark:text-mint/60">{product.brand_name ?? "Rare3"}</p>
          <h3 className="mt-1 line-clamp-2 min-h-10 text-sm font-semibold leading-snug transition-colors duration-200 group-hover:text-leaf dark:group-hover:text-amber">{product.name}</h3>
          <div className="mt-2 flex items-center justify-between">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-lg font-bold text-forest dark:text-amber">₹{product.final_price.toLocaleString("en-IN")}</span>
              {discount && <span className="text-xs text-ink/40 line-through">₹{product.price.toLocaleString("en-IN")}</span>}
            </div>
            <Rating value={product.avg_rating} count={product.rating_count} />
          </div>
          <div className="mt-3 flex items-center gap-2">
            {low ? (
              <span className="text-xs font-medium text-amber-deep dark:text-amber">Only {product.stock} left</span>
            ) : product.is_in_stock ? (
              <span className="text-xs font-medium text-leaf dark:text-mint">In stock</span>
            ) : null}
            <button
              onClick={quickAdd}
              disabled={!product.is_in_stock || adding}
              className="ml-auto cursor-pointer rounded-full border border-forest/25 px-4 py-2 text-xs font-semibold text-forest transition-all duration-200 hover:bg-forest hover:text-cream hover:shadow-md active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 dark:border-cream/25 dark:text-cream dark:hover:bg-cream dark:hover:text-forest-deep"
            >
              {adding ? "Adding…" : "Add to cart"}
            </button>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
