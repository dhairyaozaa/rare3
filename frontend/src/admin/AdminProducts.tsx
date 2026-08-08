import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { adminApi, catalogApi } from "@/api";
import { errorMessage } from "@/api/client";
import type { Product } from "@/api/types";
import { Badge, Button, EmptyState, Field, Input, Modal, Select, Skeleton, Textarea } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useDebounce } from "@/hooks/useDebounce";

export function AdminProducts() {
  useDocumentTitle("Products");
  const { toast } = useToast();
  const [params] = useSearchParams();
  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState(params.get("q") ?? "");
  const [stockStatus, setStockStatus] = useState("");
  const debouncedQ = useDebounce(q, 350);
  const [editing, setEditing] = useState<Product | null>(null);
  const [creating, setCreating] = useState(false);
  const [restock, setRestock] = useState<Product | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminApi.products({ q: debouncedQ || undefined, stock_status: stockStatus || undefined, page, page_size: 12 });
      setItems(data.items);
      setTotal(data.total);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, stockStatus, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const del = async (p: Product) => {
    if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try {
      await adminApi.deleteProduct(p.id);
      toast("Product deleted", "info");
      void load();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Products</h1>
          <p className="text-sm text-ink/55 dark:text-cream/55">{total} products</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search name or SKU…" className="w-full sm:w-52" />
          <Select value={stockStatus} onChange={(e) => { setStockStatus(e.target.value); setPage(1); }} className="w-full sm:w-40">
            <option value="">All stock</option>
            <option value="in_stock">In stock</option>
            <option value="low">Low stock</option>
            <option value="out_of_stock">Out of stock</option>
          </Select>
          <Button onClick={() => setCreating(true)} className="w-full sm:w-auto">+ New product</Button>
        </div>
      </div>

      {loading ? (
        <div className="mt-6 grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-56 rounded-2xl" />)}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6"><EmptyState icon="🍽️" title="No products found" body="Adjust your search or create a new product." /></div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((p) => (
            <div key={p.id} className="card overflow-hidden">
              <div className="relative aspect-[4/3] bg-mint dark:bg-forest">
                {p.primary_image ? (
                  <img src={p.primary_image} alt={p.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-3xl text-leaf/40">{p.name.slice(0, 1)}</div>
                )}
                <div className="absolute left-2 top-2 flex flex-wrap gap-1">
                  {p.is_featured && <Badge tone="amber">Featured</Badge>}
                  {p.is_bestseller && <Badge tone="green">Bestseller</Badge>}
                  {!p.is_active && <Badge tone="red">Hidden</Badge>}
                </div>
                {p.stock === 0 && <div className="absolute inset-x-0 bottom-0 bg-red-600/90 py-0.5 text-center text-[10px] font-bold text-white">OUT OF STOCK</div>}
              </div>
              <div className="p-4">
                <p className="truncate text-sm font-semibold">{p.name}</p>
                <p className="text-xs text-ink/50 dark:text-cream/50">{p.sku}</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-bold">₹{p.final_price.toLocaleString("en-IN")} <span className="text-xs font-normal text-ink/40 line-through">₹{p.price.toLocaleString("en-IN")}</span></span>
                  <Badge tone={p.stock > 10 ? "green" : p.stock > 0 ? "amber" : "red"}>{p.stock} in stock</Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => setRestock(p)} className="flex-1 px-2 py-1.5 text-xs">Restock</Button>
                  <Button variant="outline" onClick={() => setEditing(p)} className="flex-1 px-2 py-1.5 text-xs">Edit</Button>
                  <Button variant="danger" onClick={() => del(p)} className="px-2 py-1.5 text-xs">Delete</Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {total > 12 && (
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</Button>
          <span className="self-center text-sm text-ink/55 dark:text-cream/55">Page {page} of {Math.ceil(total / 12)}</span>
          <Button variant="outline" disabled={page >= Math.ceil(total / 12)} onClick={() => setPage((p) => p + 1)}>Next →</Button>
        </div>
      )}

      {(creating || editing) && (
        <ProductForm
          product={editing}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); void load(); }}
        />
      )}
      <RestockModal product={restock} onClose={() => setRestock(null)} onDone={() => { setRestock(null); void load(); }} />
    </div>
  );
}

function RestockModal({ product, onClose, onDone }: { product: Product | null; onClose: () => void; onDone: () => void }) {
  const { toast } = useToast();
  const [qty, setQty] = useState(100);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setBusy(true);
    try {
      await adminApi.restock(product.id, qty, note || undefined);
      toast(`${qty} units added to ${product.name}`, "success");
      onDone();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!product} onClose={onClose} title={`Restock · ${product?.name ?? ""}`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Quantity to add"><Input type="number" min={1} required value={qty} onChange={(e) => setQty(Number(e.target.value))} /></Field>
        <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. new batch from factory" /></Field>
        <div className="flex gap-3">
          <Button type="submit" loading={busy} className="flex-1">Add stock</Button>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}

const emptyProduct = {
  name: "", sku: "", price: 0, discount_percent: 0, stock: 0, category_id: "", brand_id: "",
  short_description: "", description: "", is_featured: false, is_trending: false, is_bestseller: false, is_active: true,
};

function ProductForm({ product, onClose, onSaved }: { product: Product | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [form, setForm] = useState(emptyProduct);
  const [cats, setCats] = useState<Array<{ id: number; name: string; parent_id: number | null }>>([]);
  const [brands, setBrands] = useState<Array<{ id: number; name: string }>>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminApi.categories().then((c) => setCats(c.flatMap((x) => [x, ...x.children]))).catch(() => undefined);
    catalogApi.brands().then(setBrands).catch(() => undefined);
    if (product) {
      setForm({
        name: product.name, sku: product.sku, price: product.price, discount_percent: product.discount_percent,
        stock: product.stock, category_id: product.category_id ? String(product.category_id) : "",
        brand_id: product.brand_id ? String(product.brand_id) : "", short_description: product.short_description ?? "",
        description: product.description ?? "", is_featured: product.is_featured, is_trending: product.is_trending,
        is_bestseller: product.is_bestseller, is_active: product.is_active,
      });
    }
  }, [product]);

  const set = (k: keyof typeof emptyProduct) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        ...form,
        category_id: form.category_id ? Number(form.category_id) : null,
        brand_id: form.brand_id ? Number(form.brand_id) : null,
        price: Number(form.price),
        discount_percent: Number(form.discount_percent),
        stock: Number(form.stock),
      };
      if (product) {
        // stock changes go through the dedicated restock endpoint
        await adminApi.updateProduct(product.id, { ...payload, stock: undefined });
      } else {
        await adminApi.createProduct(payload);
      }
      toast(product ? "Product updated" : "Product created", "success");
      onSaved();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={product ? `Edit · ${product.name}` : "New product"} wide>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><Input required value={form.name} onChange={set("name")} /></Field>
        <Field label="SKU"><Input required value={form.sku} onChange={set("sku")} /></Field>
        <Field label="Price (₹)"><Input type="number" min={0} step="0.01" required value={form.price} onChange={set("price")} /></Field>
        <Field label="Discount %"><Input type="number" min={0} max={90} value={form.discount_percent} onChange={set("discount_percent")} /></Field>
        <Field label="Stock"><Input type="number" min={0} value={form.stock} onChange={set("stock")} /></Field>
        <Field label="Category">
          <Select value={form.category_id} onChange={set("category_id")}>
            <option value="">— none —</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>{c.parent_id ? `↳ ${c.name}` : c.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Brand">
          <Select value={form.brand_id} onChange={set("brand_id")}>
            <option value="">— none —</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Short description">
          <Input value={form.short_description} onChange={set("short_description")} maxLength={400} placeholder="One line shown on cards" />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Description">
            <Textarea value={form.description} onChange={set("description")} placeholder="Full product description…" />
          </Field>
        </div>
        <div className="flex flex-wrap gap-4 sm:col-span-2">
          {(["is_featured", "is_trending", "is_bestseller", "is_active"] as const).map((k) => (
            <label key={k} className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={form[k]} onChange={set(k)} className="h-4 w-4 accent-leaf" />
              {k === "is_active" ? "Visible in store" : k.replace("is_", "").replace(/([A-Z])/g, " $1")}
            </label>
          ))}
        </div>
        <div className="flex gap-3 sm:col-span-2">
          <Button type="submit" loading={busy} className="flex-1">{product ? "Save changes" : "Create product"}</Button>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}
