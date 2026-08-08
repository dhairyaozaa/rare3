import { useCallback, useEffect, useState } from "react";

import { adminApi } from "@/api";
import { errorMessage } from "@/api/client";
import type { AdminReview } from "@/api/types";
import { Badge, Button, EmptyState, Rating, Select, Skeleton } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function AdminReviews() {
  useDocumentTitle("Reviews");
  const { toast } = useToast();
  const [items, setItems] = useState<AdminReview[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminApi.reviews({ status_filter: status || undefined, page, page_size: 15 });
      setItems(data.items);
      setTotal(data.total);
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const moderate = async (r: AdminReview, approved: boolean) => {
    try {
      await adminApi.moderateReview(r.id, approved);
      toast(`Review ${approved ? "approved" : "hidden"}`, "success");
      void load();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  const del = async (r: AdminReview) => {
    if (!confirm("Delete this review?")) return;
    try {
      await adminApi.deleteReview(r.id);
      toast("Review deleted", "info");
      void load();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Reviews</h1>
          <p className="text-sm text-ink/55 dark:text-cream/55">{total} reviews</p>
        </div>
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-full sm:w-40">
          <option value="">All reviews</option>
          <option value="pending">Pending approval</option>
          <option value="approved">Approved</option>
        </Select>
      </div>

      {loading ? (
        <div className="mt-6 space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>
      ) : items.length === 0 ? (
        <div className="mt-6"><EmptyState icon="⭐" title="No reviews found" /></div>
      ) : (
        <div className="mt-6 space-y-3">
          {items.map((r) => (
            <div key={r.id} className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-leaf text-sm font-bold text-cream">{r.user_name.slice(0, 1).toUpperCase()}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{r.user_name}</p>
                    <p className="text-xs text-ink/45 dark:text-cream/45">{new Date(r.created_at).toLocaleDateString("en-IN")} · product #{r.product_id}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Rating value={r.rating} size={13} />
                  <Badge tone={r.is_approved ? "green" : "amber"}>{r.is_approved ? "Approved" : "Pending"}</Badge>
                </div>
              </div>
              {r.title && <p className="mt-3 text-sm font-semibold">{r.title}</p>}
              <p className="mt-1 text-sm text-ink/70 dark:text-cream/70">{r.body}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {!r.is_approved && <Button onClick={() => moderate(r, true)} className="px-3 py-1.5 text-xs">✓ Approve</Button>}
                {r.is_approved && <Button variant="outline" onClick={() => moderate(r, false)} className="px-3 py-1.5 text-xs">Hide</Button>}
                <Button variant="danger" onClick={() => del(r)} className="px-3 py-1.5 text-xs">Delete</Button>
              </div>
            </div>
          ))}
        </div>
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
