import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { ordersApi } from "@/api";
import { assetUrl, errorMessage } from "@/api/client";
import type { Order } from "@/api/types";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Badge, Button, EmptyState, Skeleton } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { STATUS_LABELS } from "@/api/types";

export function OrderDetail() {
  const { orderNumber = "" } = useParams();
  const { toast } = useToast();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useDocumentTitle(order ? `Order ${order.order_number}` : "Order");

  useEffect(() => {
    ordersApi
      .detail(orderNumber)
      .then(setOrder)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [orderNumber]);

  if (loading) return <div className="container-x py-10"><Skeleton className="h-64 w-full rounded-2xl" /></div>;

  if (!order) {
    return (
      <div className="container-x py-16">
        <EmptyState icon="📦" title="Order not found" action={<Link to="/orders"><Button>Back to orders</Button></Link>} />
      </div>
    );
  }

  const addr = order.shipping_address_snapshot ?? {};

  const cancel = async () => {
    if (!confirm("Cancel this order?")) return;
    try {
      const updated = await ordersApi.cancel(order.order_number);
      setOrder(updated);
      toast("Order cancelled", "info");
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  const canCancel = ["pending", "confirmed"].includes(order.status);

  return (
    <div className="container-x py-8">
      <Breadcrumbs items={[{ label: "Orders", to: "/orders" }, { label: order.order_number }]} />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">{order.order_number}</h1>
          <p className="mt-1 text-sm text-ink/55 dark:text-cream/55">
            Placed on {new Date(order.placed_at).toLocaleString("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}
          </p>
        </div>
        <div className="flex gap-2">
          {canCancel && <Button variant="danger" onClick={cancel}>Cancel order</Button>}
          <a href={ordersApi.invoiceUrl(order.order_number)} target="_blank" rel="noreferrer">
            <Button variant="outline">⬇ Invoice</Button>
          </a>
        </div>
      </div>

      {/* timeline */}
      <div className="card mt-6 p-6">
        <div className="flex flex-wrap items-center gap-1">
          {order.status_timeline.map((s, i) => (
            <div key={s} className="flex items-center">
              <div className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${i === order.status_timeline.length - 1 ? "bg-forest text-cream dark:bg-amber dark:text-forest-deep" : "bg-mint text-forest dark:bg-cream/10 dark:text-cream/70"}`}>
                <span>{i < order.status_timeline.length - 1 ? "✓" : "●"}</span>
                {STATUS_LABELS[s] ?? s}
              </div>
              {i < order.status_timeline.length - 1 && <span className="mx-1 h-px w-4 bg-ink/20 dark:bg-cream/20" />}
            </div>
          ))}
          {order.tracking_number && (
            <p className="ml-auto text-xs text-ink/55 dark:text-cream/55">Tracking: <strong>{order.tracking_number}</strong></p>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div>
          <div className="card divide-y divide-ink/5 p-2 dark:divide-cream/10">
            {order.items.map((i) => (
              <div key={i.product_id} className="flex items-center gap-4 p-3">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-ink/10 dark:border-cream/15">
                  {i.product_image ? <img src={assetUrl(i.product_image)} alt={i.product_name} className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center bg-mint text-sm dark:bg-forest">{i.product_name.slice(0, 1)}</div>}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold">{i.product_name}</p>
                  <p className="text-xs text-ink/50 dark:text-cream/50">SKU {i.product_sku} · {i.quantity} × ₹{i.unit_price.toLocaleString("en-IN")}</p>
                </div>
                <p className="font-bold">₹{i.line_total.toLocaleString("en-IN")}</p>
              </div>
            ))}
          </div>

          {order.notes && (
            <div className="card mt-4 p-5 text-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-ink/50 dark:text-cream/50">Order notes</p>
              <p className="mt-1">{order.notes}</p>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="card p-5">
            <h2 className="font-display text-lg font-bold">Payment</h2>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="text-ink/60 dark:text-cream/60">Method</span>
              <Badge tone="slate">{order.payment?.method.toUpperCase() ?? "—"}</Badge>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-ink/60 dark:text-cream/60">Status</span>
              <Badge tone={order.payment?.status === "paid" ? "green" : order.payment?.status === "refunded" ? "red" : "amber"}>
                {order.payment?.status.toUpperCase() ?? "—"}
              </Badge>
            </div>
          </div>

          <div className="card p-5">
            <h2 className="font-display text-lg font-bold">Shipping to</h2>
            {Object.keys(addr).length > 0 ? (
              <address className="mt-2 text-sm not-italic leading-relaxed text-ink/70 dark:text-cream/70">
                <strong>{addr.full_name}</strong> · {addr.phone}<br />
                {addr.line1}{addr.line2 ? `, ${addr.line2}` : ""}<br />
                {addr.city}, {addr.state} {addr.postal_code}<br />
                {addr.country}
              </address>
            ) : (
              <p className="mt-2 text-sm text-ink/50 dark:text-cream/50">No address on file.</p>
            )}
          </div>

          <div className="card p-5">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-ink/60 dark:text-cream/60">Subtotal</dt><dd>₹{order.subtotal.toLocaleString("en-IN")}</dd></div>
              {order.discount > 0 && <div className="flex justify-between text-leaf dark:text-amber"><dt>Discount</dt><dd>−₹{order.discount.toLocaleString("en-IN")}</dd></div>}
              <div className="flex justify-between"><dt className="text-ink/60 dark:text-cream/60">Shipping</dt><dd>{order.shipping === 0 ? "FREE" : `₹${order.shipping}`}</dd></div>
              <div className="flex justify-between"><dt className="text-ink/60 dark:text-cream/60">Tax</dt><dd>₹{order.tax.toLocaleString("en-IN")}</dd></div>
            </dl>
            <div className="my-3 border-t border-dashed border-ink/15 dark:border-cream/20" />
            <div className="flex justify-between text-lg font-bold"><span>Total</span><span>₹{order.grand_total.toLocaleString("en-IN")}</span></div>
            {order.payment && <Badge tone={order.payment.status === "paid" ? "green" : "slate"} className="mt-3">Status: {order.payment.status}</Badge>}
          </div>
        </aside>
      </div>
    </div>
  );
}
