import { useCallback, useEffect, useState } from "react";

import { adminApi } from "@/api";
import { errorMessage } from "@/api/client";
import { Badge, Button, EmptyState, Input, Modal, Select, Skeleton } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useDebounce } from "@/hooks/useDebounce";
import { ORDER_STATUSES, STATUS_LABELS, type Order } from "@/api/types";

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

export function AdminOrders() {
  useDocumentTitle("Orders");
  const { toast } = useToast();
  const [items, setItems] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const debouncedQ = useDebounce(q, 350);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<Order | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminApi.orders({ q: debouncedQ || undefined, status_filter: status || undefined, page, page_size: 12 });
      setItems(data.items);
      setTotal(data.total);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (orderNumber: string, newStatus: string, tracking?: string) => {
    try {
      const updated = await adminApi.updateOrderStatus(orderNumber, newStatus, tracking);
      toast(`Order ${orderNumber} → ${STATUS_LABELS[newStatus]}`, "success");
      if (detail?.order_number === orderNumber) setDetail(updated);
      void load();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Orders</h1>
          <p className="text-sm text-ink/55 dark:text-cream/55">{total} orders</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search order # or customer…" className="w-full sm:w-60" />
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-full sm:w-40">
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="mt-6 space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
      ) : items.length === 0 ? (
        <div className="mt-6"><EmptyState icon="📦" title="No orders found" /></div>
      ) : (
        <>
          {/* Mobile card view */}
          <div className="mt-6 space-y-3 lg:hidden">
            {items.map((o) => {
              const addr = o.shipping_address_snapshot ?? {};
              const nextStatuses = getNextStatuses(o.status);
              return (
                <div key={o.id} className="card p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold">{o.order_number}</p>
                      <p className="text-sm text-ink/60 dark:text-cream/60">{addr.full_name ?? "—"}</p>
                    </div>
                    <Badge tone={STATUS_TONE[o.status] ?? "slate"}>{STATUS_LABELS[o.status] ?? o.status}</Badge>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-sm">
                    <span className="text-ink/60 dark:text-cream/60">{new Date(o.placed_at).toLocaleDateString("en-IN")}</span>
                    <span className="font-semibold">₹{o.grand_total.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <span className="text-ink/50 dark:text-cream/50">{o.payment?.method.toUpperCase()}</span>
                    <Badge tone={o.payment?.status === "paid" ? "green" : "amber"}>{o.payment?.status ?? "—"}</Badge>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Select value="" onChange={(e) => e.target.value && updateStatus(o.order_number, e.target.value)} className="flex-1 py-1.5 text-xs">
                      <option value="">Update status…</option>
                      {nextStatuses.map((s) => (
                        <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                      ))}
                    </Select>
                    <button onClick={() => setDetail(o)} className="cursor-pointer rounded-lg bg-leaf/10 px-3 py-1.5 text-xs font-semibold text-leaf transition hover:bg-leaf/20 dark:text-amber dark:hover:bg-amber/20">View</button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table view */}
          <div className="card mt-6 hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink/10 text-xs uppercase tracking-wider text-ink/50 dark:border-cream/10 dark:text-cream/50">
                  <th className="p-3 font-semibold">Order</th>
                  <th className="p-3 font-semibold">Customer</th>
                  <th className="p-3 font-semibold">Date</th>
                  <th className="p-3 font-semibold">Total</th>
                  <th className="p-3 font-semibold">Payment</th>
                  <th className="p-3 font-semibold">Status</th>
                  <th className="p-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((o) => {
                  const addr = o.shipping_address_snapshot ?? {};
                  const nextStatuses = getNextStatuses(o.status);
                  return (
                    <tr key={o.id} className="border-b border-ink/5 last:border-0 hover:bg-mint/40 dark:border-cream/5 dark:hover:bg-cream/5">
                      <td className="p-3 font-semibold">{o.order_number}</td>
                      <td className="p-3">{addr.full_name ?? "—"}</td>
                      <td className="p-3 text-ink/60 dark:text-cream/60">{new Date(o.placed_at).toLocaleDateString("en-IN")}</td>
                      <td className="p-3 font-semibold">₹{o.grand_total.toLocaleString("en-IN")}</td>
                      <td className="p-3 text-xs">{o.payment?.method.toUpperCase()} · <Badge tone={o.payment?.status === "paid" ? "green" : "amber"}>{o.payment?.status ?? "—"}</Badge></td>
                      <td className="p-3"><Badge tone={STATUS_TONE[o.status] ?? "slate"}>{STATUS_LABELS[o.status] ?? o.status}</Badge></td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <Select value="" onChange={(e) => e.target.value && updateStatus(o.order_number, e.target.value)} className="w-32 py-1 text-xs">
                            <option value="">Update…</option>
                            {nextStatuses.map((s) => (
                              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                            ))}
                          </Select>
                          <button onClick={() => setDetail(o)} className="cursor-pointer text-xs font-semibold text-leaf hover:underline dark:text-amber">View</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {total > 12 && (
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</Button>
          <span className="self-center text-sm">Page {page} of {Math.ceil(total / 12)}</span>
          <Button variant="outline" disabled={page >= Math.ceil(total / 12)} onClick={() => setPage((p) => p + 1)}>Next →</Button>
        </div>
      )}

      <OrderDetailModal order={detail} onClose={() => setDetail(null)} onUpdate={(o) => setDetail(o)} />
    </div>
  );
}

function getNextStatuses(current: string): string[] {
  const map: Record<string, string[]> = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["packed", "cancelled"],
    packed: ["shipped", "cancelled"],
    shipped: ["out_for_delivery", "delivered", "cancelled"],
    out_for_delivery: ["delivered", "cancelled"],
    delivered: ["refunded"],
  };
  return map[current] ?? [];
}

function OrderDetailModal({ order, onClose, onUpdate }: { order: Order | null; onClose: () => void; onUpdate: (o: Order) => void }) {
  const { toast } = useToast();
  const [tracking, setTracking] = useState(order?.tracking_number ?? "");

  useEffect(() => setTracking(order?.tracking_number ?? ""), [order]);

  if (!order) return null;
  const addr = order.shipping_address_snapshot ?? {};

  return (
    <Modal open onClose={onClose} title={order.order_number} wide>
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-ink/50 dark:text-cream/50">Items</h4>
          <div className="mt-2 space-y-2">
            {order.items.map((i) => (
              <div key={i.product_id} className="flex justify-between rounded-lg bg-ink/5 p-2.5 text-sm dark:bg-cream/5">
                <span className="font-medium">{i.product_name} <span className="text-ink/45 dark:text-cream/45">×{i.quantity}</span></span>
                <span className="font-semibold">₹{i.line_total.toLocaleString("en-IN")}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            {[["Subtotal", `₹${order.subtotal}`], ["Discount", `−₹${order.discount}`], ["Tax", `₹${order.tax}`], ["Shipping", order.shipping === 0 ? "FREE" : `₹${order.shipping}`]].map(([k, v]) => (
              <div key={k} className="flex justify-between"><span className="text-ink/55 dark:text-cream/55">{k}</span><span className="font-semibold">{v}</span></div>
            ))}
            <div className="col-span-2 flex justify-between border-t border-ink/10 pt-2 font-bold dark:border-cream/15">
              <span>Total</span><span>₹{order.grand_total.toLocaleString("en-IN")}</span>
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-ink/50 dark:text-cream/50">Customer & shipping</h4>
          <div className="mt-2 rounded-xl bg-ink/5 p-3 text-sm dark:bg-cream/5">
            <p className="font-semibold">{addr.full_name ?? "—"}</p>
            <p className="text-ink/55 dark:text-cream/55">{addr.phone}</p>
            <p className="mt-1 text-xs leading-relaxed">{addr.line1}, {addr.city}, {addr.state} {addr.postal_code}<br />{addr.country}</p>
          </div>
          <h4 className="mt-4 text-xs font-bold uppercase tracking-wider text-ink/50 dark:text-cream/50">Update status</h4>
          <div className="mt-2 space-y-2">
            <Select
              value={order.status}
              onChange={async (e) => {
                try {
                  const updated = await adminApi.updateOrderStatus(order.order_number, e.target.value);
                  toast(`Order → ${STATUS_LABELS[e.target.value]}`, "success");
                  onUpdate(updated);
                } catch (err) {
                  toast(errorMessage(err), "error");
                }
              }}
              className="w-full"
            >
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>{STATUS_LABELS[s]}</option>
              ))}
            </Select>
            <div className="flex gap-2">
              <Input value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Tracking number…" />
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    const updated = await adminApi.updateOrderStatus(order.order_number, order.status, tracking || undefined);
                    toast("Tracking updated", "success");
                    onUpdate(updated);
                  } catch (e) {
                    toast(errorMessage(e), "error");
                  }
                }}
              >
                Save
              </Button>
            </div>
            <p className="text-xs text-ink/45 dark:text-cream/45">
              Payment: <strong>{order.payment?.method.toUpperCase()}</strong> · {order.payment?.status}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
