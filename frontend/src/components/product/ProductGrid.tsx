import type { Product } from "@/api/types";
import { ProductCard } from "./ProductCard";
import { ProductCardSkeleton } from "@/components/ui";

export function ProductGrid({ products, loading, skeletons = 8 }: { products: Product[]; loading?: boolean; skeletons?: number }) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4">
        {Array.from({ length: skeletons }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} index={i} />
      ))}
    </div>
  );
}
