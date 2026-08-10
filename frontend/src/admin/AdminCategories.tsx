import { useCallback, useEffect, useState } from "react";

import { adminApi } from "@/api";
import { errorMessage } from "@/api/client";
import type { Category } from "@/api/types";
import { Badge, Button, Field, Input, Modal, Textarea } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function AdminCategories() {
  useDocumentTitle("Categories");
  const { toast } = useToast();
  const [cats, setCats] = useState<Category[]>([]);
  const [editing, setEditing] = useState<Category | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      setCats(await adminApi.categories());
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const del = async (c: Category) => {
    if (!confirm(`Delete category "${c.name}"?`)) return;
    try {
      await adminApi.deleteCategory(c.id);
      toast("Category deleted", "info");
      void load();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold sm:text-2xl">Categories</h1>
          <p className="text-sm text-ink/55 dark:text-cream/55">Organize the catalog — parent categories nest children.</p>
        </div>
        <Button onClick={() => setCreating(true)}>+ New category</Button>
      </div>

      <div className="mt-4 sm:mt-6 grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cats.map((c) => (
          <div key={c.id} className="card p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">{c.name}</h3>
              <Badge tone={c.is_active ? "green" : "red"}>{c.is_active ? "Active" : "Hidden"}</Badge>
            </div>
            <p className="mt-1 text-xs text-ink/55 dark:text-cream/55">{c.description}</p>
            {c.children.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {c.children.map((ch) => (
                  <span key={ch.id} className="chip">{ch.name}</span>
                ))}
              </div>
            )}
            <div className="mt-4 flex gap-2">
              <Button variant="outline" onClick={() => setEditing(c)} className="flex-1 px-2 py-1.5 text-xs">Edit</Button>
              <Button variant="danger" onClick={() => del(c)} className="px-3 py-1.5 text-xs">Delete</Button>
            </div>
          </div>
        ))}
      </div>

      {(creating || editing) && (
        <CategoryForm
          category={editing}
          parents={cats}
          onClose={() => { setCreating(false); setEditing(null); }}
          onSaved={() => { setCreating(false); setEditing(null); void load(); }}
        />
      )}
    </div>
  );
}

const empty = { name: "", description: "", parent_id: "", sort_order: 0, is_active: true };

function CategoryForm({ category, parents, onClose, onSaved }: { category: Category | null; parents: Category[]; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (category) {
      setForm({
        name: category.name,
        description: category.description ?? "",
        parent_id: category.parent_id ? String(category.parent_id) : "",
        sort_order: category.sort_order,
        is_active: category.is_active,
      });
    }
  }, [category]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = { ...form, parent_id: form.parent_id ? Number(form.parent_id) : null, sort_order: Number(form.sort_order) };
      if (category) await adminApi.updateCategory(category.id, payload);
      else await adminApi.createCategory(payload);
      toast(category ? "Category updated" : "Category created", "success");
      onSaved();
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={category ? `Edit · ${category.name}` : "New category"}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name"><Input required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
        <Field label="Parent category">
          <select
            className="input"
            value={form.parent_id}
            disabled={!!category}
            onChange={(e) => setForm((f) => ({ ...f, parent_id: e.target.value }))}
          >
            <option value="">— root —</option>
            {parents.filter((p) => p.id !== category?.id).map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Description"><Textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Sort order"><Input type="number" value={form.sort_order} onChange={(e) => setForm((f) => ({ ...f, sort_order: Number(e.target.value) }))} /></Field>
          <Field label="Visibility">
            <select className="input" value={form.is_active ? "1" : "0"} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.value === "1" }))}>
              <option value="1">Active</option>
              <option value="0">Hidden</option>
            </select>
          </Field>
        </div>
        <div className="flex gap-3">
          <Button type="submit" loading={busy} className="flex-1">Save</Button>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}
