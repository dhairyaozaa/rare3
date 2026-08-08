import { useCallback, useEffect, useState } from "react";

import { adminApi } from "@/api";
import { errorMessage } from "@/api/client";
import type { AdminUser } from "@/api/types";
import { Badge, Button, EmptyState, Input, Skeleton } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useDebounce } from "@/hooks/useDebounce";

export function AdminUsers() {
  useDocumentTitle("Customers");
  const { toast } = useToast();
  const [items, setItems] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const debouncedQ = useDebounce(q, 350);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminApi.users({ q: debouncedQ || undefined, page, page_size: 15 });
      setItems(data.items);
      setTotal(data.total);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (u: AdminUser) => {
    try {
      await adminApi.toggleUser(u.id, !u.is_active);
      toast(`${u.full_name} ${u.is_active ? "disabled" : "enabled"}`, "info");
      void load();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Customers</h1>
          <p className="text-sm text-ink/55 dark:text-cream/55">{total} registered customers</p>
        </div>
        <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search name or email…" className="w-full sm:w-64" />
      </div>

      {loading ? (
        <div className="mt-6 space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
      ) : items.length === 0 ? (
        <div className="mt-6"><EmptyState icon="👥" title="No customers found" /></div>
      ) : (
        <>
          {/* Mobile card view */}
          <div className="mt-6 space-y-3 lg:hidden">
            {items.map((u) => (
              <div key={u.id} className="card p-4">
                <div className="flex items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{u.full_name}</p>
                    <p className="text-xs text-ink/50 dark:text-cream/50 truncate">{u.email}</p>
                  </div>
                  <Badge tone={u.is_active ? "green" : "red"}>{u.is_active ? "Active" : "Disabled"}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                  <div>
                    <p className="text-ink/50 dark:text-cream/50">Joined</p>
                    <p className="font-semibold">{new Date(u.created_at).toLocaleDateString("en-IN")}</p>
                  </div>
                  <div>
                    <p className="text-ink/50 dark:text-cream/50">Orders</p>
                    <p className="font-semibold">{u.order_count}</p>
                  </div>
                  <div>
                    <p className="text-ink/50 dark:text-cream/50">Spend</p>
                    <p className="font-semibold">₹{u.total_spend.toLocaleString("en-IN")}</p>
                  </div>
                </div>
                <div className="mt-3">
                  <Button variant={u.is_active ? "danger" : "outline"} onClick={() => toggle(u)} className="w-full px-3 py-1.5 text-xs">
                    {u.is_active ? "Disable" : "Enable"}
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop table view */}
          <div className="card mt-6 hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink/10 text-xs uppercase tracking-wider text-ink/50 dark:border-cream/10 dark:text-cream/50">
                  <th className="p-3 font-semibold">Customer</th>
                  <th className="p-3 font-semibold">Joined</th>
                  <th className="p-3 font-semibold">Orders</th>
                  <th className="p-3 font-semibold">Spend</th>
                  <th className="p-3 font-semibold">Status</th>
                  <th className="p-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((u) => (
                  <tr key={u.id} className="border-b border-ink/5 last:border-0 dark:border-cream/5">
                    <td className="p-3">
                      <p className="font-semibold">{u.full_name}</p>
                      <p className="text-xs text-ink/50 dark:text-cream/50">{u.email}{u.phone ? ` · ${u.phone}` : ""}</p>
                    </td>
                    <td className="p-3 text-ink/60 dark:text-cream/60">{new Date(u.created_at).toLocaleDateString("en-IN")}</td>
                    <td className="p-3">{u.order_count}</td>
                    <td className="p-3 font-semibold">₹{u.total_spend.toLocaleString("en-IN")}</td>
                    <td className="p-3"><Badge tone={u.is_active ? "green" : "red"}>{u.is_active ? "Active" : "Disabled"}</Badge></td>
                    <td className="p-3">
                      <Button variant={u.is_active ? "danger" : "outline"} onClick={() => toggle(u)} className="px-3 py-1 text-xs">
                        {u.is_active ? "Disable" : "Enable"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {total > 15 && (
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</Button>
          <span className="self-center text-sm">Page {page} of {Math.ceil(total / 15)}</span>
          <Button variant="outline" disabled={page >= Math.ceil(total / 15)} onClick={() => setPage((p) => p + 1)}>Next →</Button>
        </div>
      )}
    </div>
  );
}
