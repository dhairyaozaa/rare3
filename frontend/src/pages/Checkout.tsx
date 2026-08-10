import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { couponsApi, ordersApi, paymentsApi, usersApi } from "@/api";
import { errorMessage } from "@/api/client";
import type { Address, Order } from "@/api/types";
import { ProductImage } from "@/components/product/ProductCard";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Button, EmptyState, Field, Input, Textarea } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";

const METHODS = [
  { id: "cod", label: "Cash on Delivery", desc: "Pay when your order arrives", icon: "💵" },
  { id: "stripe", label: "Card (Stripe)", desc: "Visa · Mastercard · UPI", icon: "💳" },
  { id: "razorpay", label: "Razorpay", desc: "UPI · Cards · Netbanking · Wallets", icon: "⚡" },
];

const emptyAddr = {
  full_name: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postal_code: "",
  country: "India",
};

export function Checkout() {
  const { user } = useAuth();
  const { cart, refresh } = useCart();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<number | "new">("new");
  const [form, setForm] = useState(emptyAddr);
  const [method, setMethod] = useState("cod");
  const [notes, setNotes] = useState("");
  const [placing, setPlacing] = useState(false);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const appliedCoupon = localStorage.getItem("rare3_coupon");

  useEffect(() => {
    if (appliedCoupon && cart) {
      couponsApi
        .validate(appliedCoupon, cart.subtotal)
        .then((r) => setCouponDiscount(r.discount))
        .catch(() => setCouponDiscount(0));
    }
  }, [appliedCoupon, cart?.subtotal]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (user) usersApi.addresses().then(setAddresses).catch(() => undefined);
  }, [user]);

  const set = (k: keyof typeof emptyAddr) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const placeOrder = async () => {
    if (!cart || cart.item_count === 0) return;
    setPlacing(true);
    try {
      const shipping_address = selectedAddress === "new" ? form : null;
      const address_id = selectedAddress === "new" ? undefined : selectedAddress;
      const order = await ordersApi.checkout({
        address_id,
        shipping_address,
        coupon_code: appliedCoupon,
        payment_method: method,
        notes: notes || null,
      });
      localStorage.removeItem("rare3_coupon");
      await refresh();
      if (method === "cod") {
        toast(`Order ${order.order_number} confirmed!`, "success");
        navigate(`/order/${order.order_number}`);
        return;
      }
      await processCardPayment(order);
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setPlacing(false);
    }
  };

  const processCardPayment = async (order: Order) => {
    try {
      const intent = await paymentsApi.intent(order.order_number);
      if (intent.status === "ready" && intent.client_secret) {
        // Demo mode: simulate a successful hosted-card flow, then confirm.
        toast("Simulating card payment…", "info");
        await new Promise((r) => setTimeout(r, 1600));
        await paymentsApi.confirm(order.order_number, `pi_demo_${Date.now()}`);
        toast("Payment successful — order confirmed!", "success");
      } else if (intent.razorpay_order_id) {
        toast("Opening Razorpay checkout (demo)…", "info");
        await new Promise((r) => setTimeout(r, 1600));
        await paymentsApi.confirm(order.order_number, `order_${intent.razorpay_order_id}`);
        toast("Payment successful — order confirmed!", "success");
      } else {
        await paymentsApi.confirm(order.order_number, "cod_demo");
      }
      navigate(`/order/${order.order_number}`);
    } catch (e) {
      toast(`Order placed, but payment failed: ${errorMessage(e)} — complete it from your orders.`, "error");
      navigate(`/order/${order.order_number}`);
    }
  };

  if (!user) {
    return (
      <div className="container-x py-16">
        <EmptyState
          icon="🔐"
          title="Sign in to check out"
          body="Your cart is waiting. Create an account or log in to place your order."
          action={<Link to="/login?next=/checkout"><Button>Sign in</Button></Link>}
        />
      </div>
    );
  }

  if (!cart || cart.item_count === 0) {
    return (
      <div className="container-x py-16">
        <EmptyState icon="🛒" title="Your cart is empty" action={<Link to="/shop"><Button>Shop now</Button></Link>} />
      </div>
    );
  }

  return (
    <div className="container-x py-6 sm:py-8">
      <Breadcrumbs items={[{ label: "Cart", to: "/cart" }, { label: "Checkout" }]} />
      <h1 className="mt-3 font-display text-xl font-bold sm:text-2xl md:text-3xl">Checkout</h1>

      <div className="mt-4 sm:mt-6 grid gap-5 sm:gap-6 lg:grid-cols-[1fr_400px] lg:gap-8">
        <div className="space-y-6">
          {/* address */}
          <section className="card p-6">
            <h2 className="font-display text-lg font-bold">1 · Shipping address</h2>
            {addresses.length > 0 && (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {addresses.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setSelectedAddress(a.id)}
                    className={`cursor-pointer rounded-xl border-2 p-3 text-left text-sm transition ${
                      selectedAddress === a.id ? "border-leaf bg-mint dark:border-amber dark:bg-amber/10" : "border-ink/10 hover:border-leaf/50 dark:border-cream/15"
                    }`}
                  >
                    <p className="font-semibold">{a.full_name} {a.is_default && <span className="text-xs text-leaf dark:text-amber">· default</span>}</p>
                    <p className="mt-0.5 text-xs text-ink/60 dark:text-cream/60">{a.line1}, {a.city}, {a.state} {a.postal_code}, {a.country}</p>
                    <p className="mt-0.5 text-xs text-ink/45 dark:text-cream/45">{a.phone}</p>
                  </button>
                ))}
                <button
                  onClick={() => setSelectedAddress("new")}
                  className={`cursor-pointer rounded-xl border-2 border-dashed p-3 text-sm font-semibold transition ${
                    selectedAddress === "new" ? "border-leaf bg-mint text-leaf dark:border-amber dark:bg-amber/10 dark:text-amber" : "border-ink/15 text-ink/55 hover:border-leaf dark:border-cream/20 dark:text-cream/55"
                  }`}
                >
                  + Use a new address
                </button>
              </div>
            )}

            {selectedAddress === "new" && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Full name"><Input value={form.full_name} onChange={set("full_name")} required placeholder="Jane Doe" /></Field>
                <Field label="Phone"><Input value={form.phone} onChange={set("phone")} required placeholder="+91 …" /></Field>
                <Field label="Address line 1" ><Input value={form.line1} onChange={set("line1")} required placeholder="House, street, area" /></Field>
                <Field label="Address line 2 (optional)"><Input value={form.line2} onChange={set("line2")} placeholder="Landmark, building" /></Field>
                <Field label="City"><Input value={form.city} onChange={set("city")} required placeholder="Mumbai" /></Field>
                <Field label="State"><Input value={form.state} onChange={set("state")} required placeholder="Maharashtra" /></Field>
                <Field label="Postal code"><Input value={form.postal_code} onChange={set("postal_code")} required placeholder="400001" /></Field>
                <Field label="Country"><Input value={form.country} onChange={set("country")} required /></Field>
                <div className="sm:col-span-2">
                  <Field label="Shipping notes (optional)"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery instructions…" /></Field>
                </div>
              </div>
            )}
          </section>

          {/* payment */}
          <section className="card p-6">
            <h2 className="font-display text-lg font-bold">2 · Payment method</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {METHODS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMethod(m.id)}
                  className={`cursor-pointer rounded-xl border-2 p-4 text-left transition ${
                    method === m.id ? "border-leaf bg-mint dark:border-amber dark:bg-amber/10" : "border-ink/10 hover:border-leaf/50 dark:border-cream/15"
                  }`}
                >
                  <span className="text-2xl">{m.icon}</span>
                  <p className="mt-2 text-sm font-bold">{m.label}</p>
                  <p className="mt-0.5 text-xs text-ink/55 dark:text-cream/55">{m.desc}</p>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* summary */}
        <aside className="card h-fit p-6 lg:sticky lg:top-28">
          <h2 className="font-display text-lg font-bold">Order summary</h2>
          <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
            {cart.lines.filter((l) => !l.saved_for_later).map((l) => (
              <div key={l.product.id} className="flex items-center gap-3">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg">
                  <ProductImage product={l.product} className="h-full w-full" />
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-forest text-[10px] font-bold text-cream">{l.quantity}</span>
                </div>
                <p className="flex-1 truncate text-xs font-medium">{l.product.name}</p>
                <p className="text-sm font-bold">₹{(l.product.final_price * l.quantity).toLocaleString("en-IN")}</p>
              </div>
            ))}
          </div>
          <dl className="mt-4 space-y-2 border-t border-dashed border-ink/15 pt-4 text-sm dark:border-cream/20">
            <div className="flex justify-between"><dt className="text-ink/60 dark:text-cream/60">Subtotal</dt><dd>₹{cart.subtotal.toLocaleString("en-IN")}</dd></div>
            {appliedCoupon && couponDiscount > 0 && (
              <div className="flex justify-between text-leaf dark:text-amber"><dt>Coupon {appliedCoupon}</dt><dd>−₹{couponDiscount.toLocaleString("en-IN")}</dd></div>
            )}
            <div className="flex justify-between"><dt className="text-ink/60 dark:text-cream/60">Shipping</dt><dd>{cart.shipping === 0 ? "FREE" : `₹${cart.shipping}`}</dd></div>
            <div className="flex justify-between"><dt className="text-ink/60 dark:text-cream/60">Tax (5%)</dt><dd>₹{cart.tax.toLocaleString("en-IN")}</dd></div>
          </dl>
          <div className="mt-3 flex justify-between text-xl font-bold">
            <span>Total</span>
            <span>₹{Math.max(cart.grand_total - couponDiscount, 0).toLocaleString("en-IN")}</span>
          </div>
          <Button onClick={placeOrder} loading={placing} className="mt-5 w-full py-3">
            {placing ? "Placing order…" : method === "cod" ? "Place order (COD)" : "Pay securely"}
          </Button>
          <p className="mt-3 text-center text-[11px] text-ink/45 dark:text-cream/45">
            🔒 Demo checkout — no real payment is processed.
          </p>
        </aside>
      </div>
    </div>
  );
}
