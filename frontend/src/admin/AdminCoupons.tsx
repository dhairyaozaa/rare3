import { useCallback, useEffect, useState } from "react";

import { adminApi } from "@/api";
import { errorMessage } from "@/api/client";
import type { Coupon } from "@/api/types";
import { Badge, Button, EmptyState, Field, Input, Modal, Select } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function AdminCoupons() {
  useDocumentTitle("Coupons");
  const { toast } = useToast();
  const [items, setItems] = useState<Coupon[]>([]);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await adminApi.coupons());
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const del = async (c: Coupon) => {
    if (!confirm(`Delete coupon ${c.code}?`)) return;
    try {
      await adminApi.deleteCoupon(c.id);
      toast("Coupon deleted", "info");
      void load();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Coupons</h1>
          <p className="text-sm text-ink/55 dark:text-cream/55">Percentage, fixed and bulk discounts.</p>
        </div>
        <Button onClick={() => setCreating(true)}>+ New coupon</Button>
      </div>

      {/* Mobile card view */}
      <div className="mt-6 space-y-3 lg:hidden">
        {items.length === 0 && <EmptyState icon="🎟️" title="No coupons yet" />}
        {items.map((c) => (
          <div key={c.id} className="card p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono font-bold text-lg">{c.code}</p>
                <p className="text-xs text-ink/55 dark:text-cream/55">{c.type === "percent" ? "Percent" : "Fixed"} · ₹{c.min_order_amount} min</p>
              </div>
              <Badge tone={c.is_active ? "green" : "red"}>{c.is_active ? "Active" : "Disabled"}</Badge>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div>
                <p className="text-ink/50 dark:text-cream/50 text-xs">Value</p>
                <p className="font-semibold">{c.type === "percent" ? `${c.value}%` : `₹${c.value}`}</p>
              </div>
              <div>
                <p className="text-ink/50 dark:text-cream/50 text-xs">Usage</p>
                <p className="font-semibold">{c.used_count}{c.usage_limit ? ` / ${c.usage_limit}` : ""}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-xs text-ink/55 dark:text-cream/55">Expires: {c.expires_at ? new Date(c.expires_at).toLocaleDateString("en-IN") : "Never"}</span>
              <Button variant="danger" onClick={() => del(c)} className="px-3 py-1.5 text-xs">Delete</Button>
            </div>
          </div>
        ))}
      </div>

      {/* Desktop table view */}
      <div className="card mt-6 hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-ink/10 text-xs uppercase tracking-wider text-ink/50 dark:border-cream/10 dark:text-cream/50">
              <th className="p-3 font-semibold">Code</th>
              <th className="p-3 font-semibold">Type</th>
              <th className="p-3 font-semibold">Value</th>
              <th className="p-3 font-semibold">Min order</th>
              <th className="p-3 font-semibold">Usage</th>
              <th className="p-3 font-semibold">Expiry</th>
              <th className="p-3 font-semibold">Status</th>
              <th className="p-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} className="border-b border-ink/5 last:border-0 dark:border-cream/5">
                <td className="p-3 font-mono font-bold">{c.code}</td>
                <td className="p-3">{c.type === "percent" ? "Percent" : "Fixed"}</td>
                <td className="p-3 font-semibold">{c.type === "percent" ? `${c.value}%` : `₹${c.value}`}{c.max_discount ? ` (max ₹${c.max_discount})` : ""}</td>
                <td className="p-3">₹{c.min_order_amount}</td>
                <td className="p-3">{c.used_count}{c.usage_limit ? ` / ${c.usage_limit}` : ""}</td>
                <td className="p-3 text-ink/55 dark:text-cream/55">{c.expires_at ? new Date(c.expires_at).toLocaleDateString("en-IN") : "Never"}</td>
                <td className="p-3"><Badge tone={c.is_active ? "green" : "red"}>{c.is_active ? "Active" : "Disabled"}</Badge></td>
                <td className="p-3"><Button variant="danger" onClick={() => del(c)} className="px-2 py-1 text-xs">Delete</Button></td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={8} className="p-6 text-center text-ink/50 dark:text-cream/50">No coupons yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {creating && <CouponForm onClose={() => setCreating(false)} onSaved={() => { setCreating(false); void load(); }} />}
    </div>
  );
}

const empty = { code: "", type: "percent", value: "10", min_order_amount: "0", max_discount: "", usage_limit: "", expires_at: "", is_active: true };

function CouponForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminApi.createCoupon({
        code: form.code,
        type: form.type as "percent" | "fixed",
        value: Number(form.value),
        min_order_amount: Number(form.min_order_amount),
        max_discount: form.max_discount ? Number(form.max_discount) : undefined,
        usage_limit: form.usage_limit ? Number(form.usage_limit) : undefined,
        expires_at: form.expires_at || undefined,
        is_active: form.is_active,
      });
      toast("Coupon created", "success");
      onSaved();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="New coupon">
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Code"><Input required value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="SUMMER25" /></Field>
        <Field label="Type">
          <Select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}>
            <option value="percent">Percentage off</option>
            <option value="fixed">Fixed amount off</option>
          </Select>
        </Field>
        <Field label={form.type === "percent" ? "Percent off" : "Amount off (₹)"}><Input type="number" min={1} required value={form.value} onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))} /></Field>
        <Field label="Min order (₹)"><Input type="number" min={0} value={form.min_order_amount} onChange={(e) => setForm((f) => ({ ...f, min_order_amount: e.target.value }))} /></Field>
        <Field label="Max discount (₹, optional)"><Input type="number" min={0} value={form.max_discount} onChange={(e) => setForm((f) => ({ ...f, max_discount: e.target.value }))} /></Field>
        <Field label="Usage limit (optional)"><Input type="number" min={1} value={form.usage_limit} onChange={(e) => setForm((f) => ({ ...f, usage_limit: e.target.value }))} /></Field>
        <Field label="Expires (optional)"><Input type="datetime-local" value={form.expires_at} onChange={(e) => setForm((f) => ({ ...f, expires_at: e.target.value }))} /></Field>
        <label className="flex items-center gap-2 self-end text-sm">
          <input type="checkbox" checked={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} className="h-4 w-4 accent-leaf" />
          Active
        </label>
        <div className="flex gap-3 sm:col-span-2">
          <Button type="submit" loading={busy} className="flex-1">Create coupon</Button>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}
