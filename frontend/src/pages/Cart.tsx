import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";

import { couponsApi } from "@/api";
import { errorMessage } from "@/api/client";
import { ProductImage } from "@/components/product/ProductCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Button, EmptyState, Input, Skeleton } from "@/components/ui";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";

export function Cart() {
  const { cart, loading, update, remove } = useCart();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState<string | null>(null);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [checking, setChecking] = useState(false);

  const active = cart?.lines.filter((l) => !l.saved_for_later) ?? [];
  const saved = cart?.lines.filter((l) => l.saved_for_later) ?? [];

  const applyCoupon = async () => {
    if (!code.trim() || !cart) return;
    setChecking(true);
    try {
      const res = await couponsApi.validate(code, cart.subtotal);
      setApplied(res.code);
      setCouponDiscount(res.discount);
      localStorage.setItem("rare3_coupon", res.code);
      toast(`Coupon ${res.code} applied — you save ₹${res.discount.toLocaleString("en-IN")}`, "success");
    } catch (e) {
      setApplied(null);
      setCouponDiscount(0);
      toast(errorMessage(e), "error");
    } finally {
      setChecking(false);
    }
  };

  const removeCoupon = () => {
    setApplied(null);
    setCouponDiscount(0);
    localStorage.removeItem("rare3_coupon");
  };

  // restore an applied coupon when the cart loads
  useEffect(() => {
    const saved = localStorage.getItem("rare3_coupon");
    if (saved && cart && cart.subtotal > 0) {
      couponsApi
        .validate(saved, cart.subtotal)
        .then((r) => {
          setApplied(r.code);
          setCouponDiscount(r.discount);
        })
        .catch(() => removeCoupon());
    }
  }, [cart?.subtotal]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return (
      <div className="container-x py-10">
        <Skeleton className="h-8 w-48" />
        <div className="mt-6 space-y-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!cart || active.length === 0) {
    return (
      <div className="container-x py-16">
        <Breadcrumbs items={[{ label: "Cart" }]} />
        <div className="mt-6">
          <EmptyState
            icon="🛒"
            title="Your cart is empty"
            body="Browse the collection and add something sustainable to your table."
            action={<Link to="/shop"><Button>Start shopping</Button></Link>}
          />
        </div>
      </div>
    );
  }

  const totalAfterCoupon = Math.max(cart.grand_total - couponDiscount, 0);

  return (
    <div className="container-x py-6 sm:py-8">
      <Breadcrumbs items={[{ label: "Cart" }]} />
      <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">Shopping cart</h1>

      <div className="mt-4 sm:mt-6 grid gap-6 sm:gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          {active.map((line) => (
            <div key={line.product.id} className="card card-hover flex gap-3 p-3 sm:gap-4 sm:p-4">
              <Link to={`/product/${line.product.slug}`} className="h-20 w-20 shrink-0 overflow-hidden rounded-xl sm:h-24 sm:w-24">
                <ProductImage product={line.product} className="h-full w-full" />
              </Link>
              <div className="flex flex-1 flex-col">
                <div className="flex justify-between gap-2">
                  <Link to={`/product/${line.product.slug}`} className="text-sm font-semibold hover:text-leaf dark:hover:text-amber">
                    {line.product.name}
                  </Link>
                  <p className="shrink-0 font-bold">₹{(line.product.final_price * line.quantity).toLocaleString("en-IN")}</p>
                </div>
                <p className="mt-0.5 text-xs text-ink/50 dark:text-cream/50">
                  ₹{line.product.final_price.toLocaleString("en-IN")} × {line.quantity}
                  {line.product.discount_percent > 0 && <span className="ml-1 text-leaf dark:text-amber">(-{line.product.discount_percent}%)</span>}
                </p>
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-2 sm:gap-3">
                  <div className="flex items-center rounded-full border border-ink/15 dark:border-cream/25">
                    <button onClick={() => update(line.product.id, { quantity: Math.max(1, line.quantity - 1) })} className="cursor-pointer px-3 py-1.5 font-bold transition hover:text-leaf active:scale-90" aria-label="Decrease">−</button>
                    <span className="w-8 text-center text-sm font-semibold">{line.quantity}</span>
                    <button onClick={() => update(line.product.id, { quantity: Math.min(line.product.stock, line.quantity + 1) })} className="cursor-pointer px-3 py-1.5 font-bold transition hover:text-leaf active:scale-90" aria-label="Increase">+</button>
                  </div>
                  <button onClick={() => update(line.product.id, { saved_for_later: true })} className="cursor-pointer text-xs font-medium text-ink/55 underline-offset-2 hover:underline dark:text-cream/55">
                    Save for later
                  </button>
                  <button onClick={() => remove(line.product.id)} className="cursor-pointer text-xs font-medium text-red-600 underline-offset-2 hover:underline dark:text-red-400">
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}

          {saved.length > 0 && (
            <div className="mt-8">
              <h2 className="font-display text-lg font-bold">Saved for later ({saved.length})</h2>
              <div className="mt-3 space-y-3">
                {saved.map((line) => (
                  <div key={line.product.id} className="card flex items-center gap-4 p-4 opacity-80">
                    <Link to={`/product/${line.product.slug}`} className="h-16 w-16 shrink-0 overflow-hidden rounded-lg">
                      <ProductImage product={line.product} className="h-full w-full" />
                    </Link>
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{line.product.name}</p>
                      <p className="text-xs text-ink/50 dark:text-cream/50">₹{line.product.final_price.toLocaleString("en-IN")}</p>
                    </div>
                    <Button variant="outline" onClick={() => update(line.product.id, { saved_for_later: false })} className="px-3 py-1.5 text-xs">
                      Move to cart
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* summary */}
        <aside className="h-fit space-y-4 lg:sticky lg:top-28">
          <div className="card p-6">
            <h2 className="font-display text-xl font-bold">Order summary</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-ink/60 dark:text-cream/60">Subtotal ({cart.item_count} items)</dt><dd className="font-semibold">₹{cart.subtotal.toLocaleString("en-IN")}</dd></div>
              <div className="flex justify-between"><dt className="text-ink/60 dark:text-cream/60">Shipping</dt><dd className="font-semibold">{cart.shipping === 0 ? "FREE" : `₹${cart.shipping.toLocaleString("en-IN")}`}</dd></div>
              <div className="flex justify-between"><dt className="text-ink/60 dark:text-cream/60">Tax (GST 5%)</dt><dd className="font-semibold">₹{cart.tax.toLocaleString("en-IN")}</dd></div>
              {applied && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="flex items-center justify-between text-leaf dark:text-amber"
                >
                  <dt className="flex items-center gap-2">Coupon {applied} <button onClick={removeCoupon} className="cursor-pointer text-xs underline hover:text-red-600">remove</button></dt>
                  <dd className="font-semibold">−₹{couponDiscount.toLocaleString("en-IN")}</dd>
                </motion.div>
              )}
            </dl>
            <div className="my-4 border-t border-dashed border-ink/15 dark:border-cream/20" />
            <div className="flex justify-between text-lg font-bold"><span>Grand total</span><span>₹{totalAfterCoupon.toLocaleString("en-IN")}</span></div>

            <div className="mt-5 flex gap-2">
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Coupon code" className="uppercase" />
              <Button variant="outline" onClick={applyCoupon} loading={checking}>Apply</Button>
            </div>

            <Button className="mt-4 w-full py-3" onClick={() => navigate("/checkout")}>
              Proceed to checkout →
            </Button>
            <Link to="/shop" className="mt-3 block text-center text-sm text-ink/55 hover:text-leaf dark:text-cream/55 dark:hover:text-amber">
              Continue shopping
            </Link>
          </div>
          <div className="rounded-2xl border border-leaf/20 bg-mint/60 p-4 text-xs leading-relaxed text-ink/70 dark:border-cream/10 dark:bg-forest dark:text-cream/70">
            💡 <strong>Tip:</strong> Add <strong>₹{(1999 - cart.subtotal).toLocaleString("en-IN")}</strong> more to unlock free shipping.
          </div>
        </aside>
      </div>
    </div>
  );
}
