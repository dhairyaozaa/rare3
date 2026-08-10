import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { wishlistApi } from "@/api";
import type { Product } from "@/api/types";
import { ProductGrid } from "@/components/product/ProductGrid";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Button, EmptyState } from "@/components/ui";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function Wishlist() {
  useDocumentTitle("Wishlist");
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    wishlistApi
      .list()
      .then(setItems)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container-x py-6 sm:py-8">
      <Breadcrumbs items={[{ label: "Wishlist" }]} />
      <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">My wishlist</h1>
      <div className="mt-6">
        {!loading && items.length === 0 ? (
          <EmptyState icon="🤍" title="Your wishlist is empty" body="Tap the heart on any product to save it here." action={<Link to="/shop"><Button>Browse products</Button></Link>} />
        ) : (
          <ProductGrid products={items} loading={loading} skeletons={4} />
        )}
      </div>
    </div>
  );
}
