import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate, useParams } from "react-router-dom";

import { catalogApi, reviewsApi } from "@/api";
import { assetUrl, errorMessage } from "@/api/client";
import type { Product, Review } from "@/api/types";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ProductGrid } from "@/components/product/ProductGrid";
import { WishlistButton } from "@/components/product/ProductCard";
import { Badge, Button, EmptyState, Field, Input, Rating, Skeleton, Textarea } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function ProductDetail() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const { add } = useCart();
  const { toast } = useToast();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImg, setActiveImg] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [adding, setAdding] = useState(false);

  useDocumentTitle(product?.name ?? "Product", product?.short_description ?? undefined);

  useEffect(() => {
    setLoading(true);
    setProduct(null);
    catalogApi
      .detail(slug)
      .then((p) => {
        setProduct(p);
        setActiveImg(0);
        if (p.related) {
          // preload related review counts
        }
      })
      .catch((e) => toast(errorMessage(e, "Product not found"), "error"))
      .finally(() => setLoading(false));
  }, [slug, toast]);

  useEffect(() => {
    if (product) {
      reviewsApi.forProduct(product.id).then((r) => setReviews(r.items)).catch(() => undefined);
    }
  }, [product]);

  const images = useMemo(() => {
    const urls = product ? product.images.map((i) => assetUrl(i.url)).filter((u): u is string => !!u) : [];
    if (urls.length) return urls;
    const primary = product?.primary_image ? assetUrl(product.primary_image) : undefined;
    return primary ? [primary] : [];
  }, [product]);

  if (loading) {
    return (
      <div className="container-x grid gap-10 py-10 lg:grid-cols-2">
        <Skeleton className="aspect-square w-full rounded-3xl" />
        <div className="space-y-4">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-12 w-40" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container-x py-20">
        <EmptyState icon="🍽️" title="Product not found" body="It may have been removed or the link is broken." action={<Link to="/shop"><Button>Back to shop</Button></Link>} />
      </div>
    );
  }

  const handleAdd = async (goToCart = false) => {
    if (adding) return;
    setAdding(true);
    try {
      await add(product.id, qty);
      if (goToCart) navigate("/cart");
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setAdding(false);
    }
  };

  const share = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied to clipboard", "success");
    } catch {
      toast(url, "info");
    }
  };

  const specs = product.specifications ? Object.entries(product.specifications) : [];
  const discount = product.discount_percent > 0;

  return (
    <div className="container-x py-4 sm:py-6 md:py-8">
      <Breadcrumbs
        items={[
          ...(product.category_name
            ? [{ label: product.category_name, to: `/shop?category=${product.category_slug ?? ""}` }]
            : []),
          { label: product.name },
        ]}
      />

      <div className="mt-3 sm:mt-4 grid gap-5 sm:gap-6 lg:grid-cols-2 lg:gap-10">
        {/* gallery */}
        <div>
          <div
            className="relative aspect-square cursor-zoom-in overflow-hidden rounded-3xl border border-ink/10 bg-mint dark:border-cream/10 dark:bg-forest"
            onMouseEnter={() => setZoom(true)}
            onMouseLeave={() => setZoom(false)}
          >
            <motion.img
              key={images[activeImg]}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              src={images[activeImg]}
              alt={product.name}
              className="h-full w-full object-cover"
              style={{ transform: zoom ? "scale(1.8)" : "scale(1)", transformOrigin: "50% 50%", transition: "transform 0.35s ease" }}
            />
            {discount && <Badge tone="amber" className="absolute left-4 top-4 px-3 py-1 text-sm">-{product.discount_percent}% OFF</Badge>}
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-3">
              {images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setActiveImg(i)}
                  className={`h-20 w-20 cursor-pointer overflow-hidden rounded-xl border-2 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md active:scale-95 ${i === activeImg ? "border-amber shadow-md" : "border-transparent opacity-70 hover:opacity-100"}`}
                >
                  <img src={img} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* info */}
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-leaf dark:text-amber">SKU {product.sku}</p>
          <h1 className="mt-2 font-display text-2xl font-bold leading-tight sm:text-3xl md:text-4xl">{product.name}</h1>
          <div className="mt-3 flex items-center gap-3">
            <Rating value={product.avg_rating} count={product.rating_count} size={16} />
            <Link to="#reviews" className="text-sm text-leaf underline-offset-2 hover:underline dark:text-amber">{reviews.length} reviews</Link>
          </div>

          <div className="mt-4 sm:mt-5 flex items-end gap-3">
            <span className="font-display text-3xl sm:text-4xl font-bold">₹{product.final_price.toLocaleString("en-IN")}</span>
            {discount && (
              <>
                <span className="text-lg text-ink/40 line-through dark:text-cream/40">₹{product.price.toLocaleString("en-IN")}</span>
                <span className="mb-1 text-sm font-bold text-leaf dark:text-amber">You save ₹{(product.price - product.final_price).toLocaleString("en-IN")}</span>
              </>
            )}
          </div>

          <p className="mt-3 sm:mt-4 leading-relaxed text-sm sm:text-base text-ink/70 dark:text-cream/70">{product.short_description ?? product.description}</p>

          <div className="mt-5 flex flex-wrap gap-2">
            <Badge tone={product.is_in_stock ? "green" : "red"}>{product.is_in_stock ? `In stock · ${product.stock} available` : "Out of stock"}</Badge>
            {product.is_featured && <Badge tone="amber">Featured</Badge>}
            {product.is_trending && <Badge tone="blue">Trending</Badge>}
            {product.is_bestseller && <Badge tone="green">Best seller</Badge>}
          </div>

          <div className="mt-4 sm:mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-full border border-ink/15 dark:border-cream/25">
              <button onClick={() => setQty((v) => Math.max(1, v - 1))} className="cursor-pointer px-4 py-2.5 text-lg font-bold transition hover:text-leaf active:scale-90" aria-label="Decrease">−</button>
              <span className="w-10 text-center font-semibold">{qty}</span>
              <button onClick={() => setQty((v) => Math.min(product.stock || 99, v + 1))} className="cursor-pointer px-4 py-2.5 text-lg font-bold transition hover:text-leaf active:scale-90" aria-label="Increase">+</button>
            </div>
            <Button onClick={() => handleAdd(false)} disabled={!product.is_in_stock || adding} loading={adding} className="flex-1 sm:flex-none sm:px-8">
              Add to cart
            </Button>
            <Button variant="amber" onClick={() => handleAdd(true)} disabled={!product.is_in_stock || adding} className="flex-1 sm:flex-none sm:px-8">
              Buy now
            </Button>
            <WishlistButton product={product} className="h-11 w-11" />
            <button onClick={share} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-ink/15 text-ink/60 transition-all duration-300 hover:-translate-y-0.5 hover:border-leaf hover:text-leaf active:scale-95 dark:border-cream/25 dark:text-cream/60 dark:hover:text-amber" aria-label="Share">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" /></svg>
            </button>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 text-center text-xs">
            {[
              ["🚚", "Free shipping", "over ₹1,999"],
              ["♻️", "Compostable", "home & industrial"],
              ["🛡️", "Ships in 24–48h", "pan-India"],
            ].map(([e, t, s]) => (
              <div key={t} className="rounded-2xl border border-ink/10 p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-leaf/30 hover:shadow-card dark:border-cream/10 dark:hover:border-cream/25">
                <span className="hover-icon inline-block text-xl">{e}</span>
                <p className="mt-1 font-bold">{t}</p>
                <p className="text-ink/50 dark:text-cream/50">{s}</p>
              </div>
            ))}
          </div>

          {/* specs */}
          {specs.length > 0 && (
            <div className="mt-8">
              <h2 className="font-display text-xl font-bold">Specifications</h2>
              <dl className="mt-3 grid gap-x-6 gap-y-2 rounded-2xl border border-ink/10 p-5 text-sm dark:border-cream/10 sm:grid-cols-2">
                {specs.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-ink/5 py-1.5 last:border-0 dark:border-cream/10">
                    <dt className="text-ink/55 dark:text-cream/55">{k}</dt>
                    <dd className="text-right font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {/* description */}
          {product.description && (
            <div className="mt-8">
              <h2 className="font-display text-xl font-bold">About this product</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/70 dark:text-cream/70">{product.description}</p>
            </div>
          )}
        </div>
      </div>

      {/* reviews */}
      <section id="reviews" className="mt-16">
        <h2 className="font-display text-2xl font-bold">Customer reviews</h2>
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            {reviews.length === 0 && <EmptyState icon="💬" title="No reviews yet" body="Be the first to review this product." />}
            {reviews.map((r) => (
              <div key={r.id} className="card card-hover p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-leaf text-sm font-bold text-cream">{r.user_name.slice(0, 1).toUpperCase()}</span>
                    <div>
                      <p className="text-sm font-semibold">{r.user_name}</p>
                      <p className="text-xs text-ink/45 dark:text-cream/45">{new Date(r.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
                    </div>
                  </div>
                  <Rating value={r.rating} size={13} />
                </div>
                {r.title && <p className="mt-3 font-semibold">{r.title}</p>}
                <p className="mt-1 text-sm leading-relaxed text-ink/70 dark:text-cream/70">{r.body}</p>
              </div>
            ))}
          </div>

          <ReviewForm productId={product.id} onCreated={(r) => setReviews((prev) => [r, ...prev])} />
        </div>
      </section>

      {/* related */}
      {product.related && product.related.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-2xl font-bold">You may also like</h2>
          <div className="mt-6">
            <ProductGrid products={product.related} />
          </div>
        </section>
      )}
    </div>
  );
}

function ReviewForm({ productId, onCreated }: { productId: number; onCreated: (r: Review) => void }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast("Sign in to leave a review", "info");
      return;
    }
    setSubmitting(true);
    try {
      const review = await reviewsApi.create(productId, { rating, title, body });
      onCreated(review);
      toast("Review submitted — thank you!", "success");
      setTitle("");
      setBody("");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="card h-fit p-6">
      <h3 className="font-display text-lg font-bold">Write a review</h3>
      <div className="mt-4 space-y-4">
        <Field label="Your rating">
          <Rating value={rating} interactive size={24} onChange={setRating} />
        </Field>
        <Field label="Title (optional)">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="What did you think?" />
        </Field>
        <Field label="Review">
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} required minLength={5} placeholder="Share your experience…" />
        </Field>
        <Button type="submit" loading={submitting} className="w-full">Submit review</Button>
      </div>
    </form>
  );
}
