import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { authApi, usersApi } from "@/api";
import { errorMessage } from "@/api/client";
import type { Address } from "@/api/types";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Button, EmptyState, Field, Input, Modal } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

export function Account() {
  useDocumentTitle("My account");
  const { user, setUser, logout } = useAuth();
  const { toast } = useToast();
  const [profile, setProfile] = useState({ full_name: "", phone: "" });
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [editAddress, setEditAddress] = useState<Address | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "" });

  useEffect(() => {
    if (user) {
      setProfile({ full_name: user.full_name, phone: user.phone ?? "" });
      usersApi.addresses().then(setAddresses).catch(() => undefined);
    }
  }, [user]);

  if (!user) return <EmptyState icon="🔐" title="Sign in required" action={<Link to="/login"><Button>Sign in</Button></Link>} />;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await usersApi.updateMe({ full_name: profile.full_name, phone: profile.phone || null });
      setUser(updated);
      toast("Profile updated", "success");
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await authApi.changePassword(pw.current, pw.next);
      setPw({ current: "", next: "" });
      toast("Password changed", "success");
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  };

  const deleteAddress = async (id: number) => {
    try {
      await usersApi.deleteAddress(id);
      setAddresses((a) => a.filter((x) => x.id !== id));
      toast("Address deleted", "info");
    } catch (err) {
      toast(errorMessage(err), "error");
    }
  };

  return (
    <div className="container-x py-4 sm:py-6 md:py-8">
      <Breadcrumbs items={[{ label: "Account" }]} />
      <h1 className="mt-3 font-display text-xl font-bold sm:text-2xl md:text-3xl">My account</h1>

      <div className="mt-3 sm:mt-4 grid gap-4 sm:mt-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
        {/* profile */}
        <form onSubmit={saveProfile} className="card space-y-4 p-6">
          <h2 className="font-display text-lg font-bold">Profile</h2>
          <Field label="Full name"><Input required value={profile.full_name} onChange={(e) => setProfile((p) => ({ ...p, full_name: e.target.value }))} /></Field>
          <Field label="Email"><Input value={user.email} disabled className="opacity-60" /></Field>
          <Field label="Phone"><Input value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} /></Field>
          <Button type="submit" className="w-full">Save changes</Button>
        </form>

        {/* password */}
        <form onSubmit={changePassword} className="card space-y-4 p-6">
          <h2 className="font-display text-lg font-bold">Security</h2>
          <Field label="Current password"><Input type="password" required value={pw.current} onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} /></Field>
          <Field label="New password"><Input type="password" required minLength={8} value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} /></Field>
          <Button type="submit" className="w-full">Change password</Button>
          <Button type="button" variant="ghost" className="w-full text-red-600 dark:text-red-400" onClick={() => { void logout(); }}>
            Sign out
          </Button>
        </form>

        {/* addresses */}
        <div className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Addresses</h2>
            <Button variant="outline" onClick={() => setShowNew(true)} className="px-3 py-1.5 text-xs">+ Add</Button>
          </div>
          <div className="mt-4 space-y-3">
            {addresses.length === 0 && <p className="text-sm text-ink/50 dark:text-cream/50">No saved addresses yet.</p>}
            {addresses.map((a) => (
              <div key={a.id} className="rounded-xl border border-ink/10 p-3 text-sm dark:border-cream/15">
                <p className="font-semibold">{a.full_name} {a.is_default && <span className="text-xs text-leaf dark:text-amber">· default</span>}</p>
                <p className="mt-0.5 text-xs text-ink/60 dark:text-cream/60">{a.line1}{a.line2 ? `, ${a.line2}` : ""}, {a.city}, {a.state} {a.postal_code}, {a.country}</p>
                <p className="mt-0.5 text-xs text-ink/45 dark:text-cream/45">{a.phone}</p>
                <div className="mt-2 flex gap-3 text-xs font-medium">
                  <button onClick={() => setEditAddress(a)} className="cursor-pointer text-leaf hover:underline dark:text-amber">Edit</button>
                  <button onClick={() => deleteAddress(a.id)} className="cursor-pointer text-red-600 hover:underline dark:text-red-400">Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <AddressModal open={showNew || editAddress !== null} address={editAddress} onClose={() => { setShowNew(false); setEditAddress(null); }} onSaved={(a) => {
        setAddresses((prev) => {
          const exists = prev.some((x) => x.id === a.id);
          return exists ? prev.map((x) => (x.id === a.id ? a : x)) : [...prev, a];
        });
        setShowNew(false);
        setEditAddress(null);
        toast("Address saved", "success");
      }} />
    </div>
  );
}

const emptyForm = { full_name: "", phone: "", line1: "", line2: "", city: "", state: "", postal_code: "", country: "India", is_default: false };

function AddressModal({ open, address, onClose, onSaved }: { open: boolean; address: Address | null; onClose: () => void; onSaved: (a: Address) => void }) {
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setForm(
        address
          ? {
              full_name: address.full_name ?? "",
              phone: address.phone ?? "",
              line1: address.line1 ?? "",
              line2: address.line2 ?? "",
              city: address.city ?? "",
              state: address.state ?? "",
              postal_code: address.postal_code ?? "",
              country: address.country ?? "India",
              is_default: address.is_default ?? false,
            }
          : emptyForm,
      );
    }
  }, [open, address]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const saved = address ? await usersApi.updateAddress(address.id, form) : await usersApi.createAddress(form);
      onSaved(saved);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const set = (k: keyof typeof emptyForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: k === "is_default" ? e.target.checked : e.target.value }));

  return (
    <Modal open={open} onClose={onClose} title={address ? "Edit address" : "New address"}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field label="Full name"><Input required value={form.full_name} onChange={set("full_name")} /></Field>
        <Field label="Phone"><Input required value={form.phone} onChange={set("phone")} /></Field>
        <div className="sm:col-span-2"><Field label="Address line 1"><Input required value={form.line1} onChange={set("line1")} /></Field></div>
        <div className="sm:col-span-2"><Field label="Address line 2 (optional)"><Input value={form.line2} onChange={set("line2")} /></Field></div>
        <Field label="City"><Input required value={form.city} onChange={set("city")} /></Field>
        <Field label="State"><Input required value={form.state} onChange={set("state")} /></Field>
        <Field label="Postal code"><Input required value={form.postal_code} onChange={set("postal_code")} /></Field>
        <Field label="Country"><Input required value={form.country} onChange={set("country")} /></Field>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={form.is_default} onChange={set("is_default")} className="h-4 w-4 accent-leaf" />
          Set as default address
        </label>
        <div className="flex gap-3 sm:col-span-2">
          <Button type="submit" loading={busy} className="flex-1">Save address</Button>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}
