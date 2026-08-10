import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { adminApi } from "@/api";
import { assetUrl } from "@/api/client";
import type { DashboardStats, Order, Product } from "@/api/types";
import { Badge, Skeleton, StatCard } from "@/components/ui";
import { STATUS_LABELS } from "@/api/types";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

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

export function Dashboard() {
  useDocumentTitle("Dashboard");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [lowStock, setLowStock] = useState<Product[]>([]);
  const [chart, setChart] = useState<{ date: string; revenue: number; orders: number }[]>([]);

  useEffect(() => {
    Promise.all([adminApi.dashboard(), adminApi.recentOrders(), adminApi.lowStock(), adminApi.chart(14)])
      .then(([s, o, l, c]) => {
        setStats(s);
        setOrders(o);
        setLowStock(l);
        setChart(c);
      })
      .catch(() => undefined);
  }, []);

  if (!stats) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  const maxRevenue = Math.max(...chart.map((c) => c.revenue), 1);

  return (
    <div>
      <h1 className="font-display text-xl font-bold sm:text-2xl">Dashboard</h1>
      <p className="text-sm text-ink/55 dark:text-cream/55">Store performance at a glance.</p>

      <div className="mt-4 sm:mt-6 grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total sales" value={`₹${stats.total_sales.toLocaleString("en-IN")}`} icon="💰" sub="Confirmed+ orders" tone="leaf" />
        <StatCard label="Revenue" value={`₹${stats.revenue.toLocaleString("en-IN")}`} icon="📈" sub="Delivered orders" tone="amber" />
        <StatCard label="Orders" value={stats.total_orders} icon="📦" sub={`${stats.pending_orders} pending`} tone="blue" />
        <StatCard label="Customers" value={stats.total_users} icon="👥" sub={`${stats.total_products} products live`} tone="leaf" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* chart */}
        <div className="card p-4 sm:p-6">
          <h2 className="font-display text-lg font-bold">Revenue — last 14 days</h2>
          <div className="mt-5 flex h-40 sm:h-48 items-end gap-1">
            {chart.map((c) => (
              <div key={c.date} className="group relative flex flex-1 flex-col items-center justify-end" title={`${c.date}: ₹${c.revenue.toLocaleString("en-IN")}`}>
                <div
                  className="w-full rounded-t-md bg-gradient-to-t from-leaf to-leaflight transition-all group-hover:from-amber group-hover:to-amber-deep"
                  style={{ height: `${Math.max((c.revenue / maxRevenue) * 100, 3)}%` }}
                />
              </div>
            ))}
            {chart.length === 0 && <p className="text-sm text-ink/45 dark:text-cream/45">No orders in this window yet.</p>}
          </div>
        </div>

        {/* low stock */}
        <div className="card p-4 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            Low stock alerts <Badge tone={lowStock.length ? "red" : "green"}>{lowStock.length}</Badge>
          </h2>
          <div className="mt-4 space-y-3">
            {lowStock.length === 0 && <p className="text-sm text-ink/50 dark:text-cream/50">All products are above their reorder threshold. 🌿</p>}
            {lowStock.slice(0, 6).map((p) => (
              <div key={p.id} className="flex items-center gap-3">
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg">
                  {p.primary_image && <img src={assetUrl(p.primary_image)} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{p.name}</p>
                  <p className="text-xs text-ink/50 dark:text-cream/50">{p.stock} left · SKU {p.sku}</p>
                </div>
                <Link to="/admin/products" className="shrink-0 text-xs font-semibold text-leaf hover:underline dark:text-amber">Restock</Link>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* recent orders */}
      <div className="card mt-6 p-4 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Recent orders</h2>
          <Link to="/admin/orders" className="text-sm font-semibold text-leaf hover:underline dark:text-amber">View all →</Link>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead>
              <tr className="border-b border-ink/10 text-xs uppercase tracking-wider text-ink/50 dark:border-cream/10 dark:text-cream/50">
                <th className="pb-2 pr-4 font-semibold">Order</th>
                <th className="pb-2 pr-4 font-semibold">Date</th>
                <th className="pb-2 pr-4 font-semibold">Items</th>
                <th className="pb-2 pr-4 font-semibold">Total</th>
                <th className="pb-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-ink/5 last:border-0 dark:border-cream/5">
                  <td className="py-2.5 pr-4 font-semibold">{o.order_number}</td>
                  <td className="py-2.5 pr-4 text-ink/60 dark:text-cream/60">{new Date(o.placed_at).toLocaleDateString("en-IN")}</td>
                  <td className="py-2.5 pr-4 text-ink/60 dark:text-cream/60">{o.item_count}</td>
                  <td className="py-2.5 pr-4 font-semibold">₹{o.grand_total.toLocaleString("en-IN")}</td>
                  <td className="py-2.5"><Badge tone={STATUS_TONE[o.status] ?? "slate"}>{STATUS_LABELS[o.status] ?? o.status}</Badge></td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr><td colSpan={5} className="py-6 text-center text-ink/50 dark:text-cream/50">No orders yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
