import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { ordersApi } from "@/api";
import { assetUrl } from "@/api/client";
import type { Order } from "@/api/types";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Badge, Button, EmptyState, Select, Skeleton } from "@/components/ui";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { STATUS_LABELS } from "@/api/types";

const STATUS_TONE: Record<string, string> = {
  pending: "amber",
  confirmed: "blue",
  packed: "blue",
  shipped: "blue",
  out_for_delivery: "blue",
  delivered: "green",
  cancelled: "red",
  refunded: "red",
};

export function Orders() {
  useDocumentTitle("My orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    ordersApi
      .mine(status ? { status_filter: status } : {})
      .then((r) => setOrders(r.items))
      .finally(() => setLoading(false));
  }, [status]);

  return (
    <div className="container-x py-4 sm:py-6 md:py-8">
      <Breadcrumbs items={[{ label: "Orders" }]} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-xl font-bold sm:text-2xl md:text-3xl">My orders</h1>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-40 sm:w-44">
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
      </div>

      <div className="mt-4 sm:mt-6 space-y-3 sm:space-y-4">
        {loading && [0, 1].map((i) => <Skeleton key={i} className="h-32 w-full rounded-2xl" />)}
        {!loading && orders.length === 0 && (
          <EmptyState icon="📦" title="No orders yet" body="When you place an order, it will show up here with live tracking." action={<Link to="/shop"><Button>Start shopping</Button></Link>} />
        )}
        {orders.map((o) => (
          <Link key={o.id} to={`/order/${o.order_number}`} className="card block p-5 transition hover:shadow-lift">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold">{o.order_number}</p>
                <p className="text-xs text-ink/50 dark:text-cream/50">
                  {new Date(o.placed_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {o.item_count} item(s)
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone={STATUS_TONE[o.status] ?? "slate"}>{STATUS_LABELS[o.status] ?? o.status}</Badge>
                <span className="font-display text-lg font-bold">₹{o.grand_total.toLocaleString("en-IN")}</span>
              </div>
            </div>
            <div className="mt-3 flex gap-2 overflow-hidden">
              {o.items.slice(0, 4).map((i) => (
                <div key={i.product_id} className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-ink/10 dark:border-cream/15">
                  {i.product_image ? <img src={assetUrl(i.product_image)} alt={i.product_name} className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center bg-mint text-xs dark:bg-forest">{i.product_name.slice(0, 1)}</div>}
                </div>
              ))}
              {o.items.length > 4 && <span className="self-center text-xs text-ink/50 dark:text-cream/50">+{o.items.length - 4} more</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
