import { useState } from "react";
import { Link } from "react-router-dom";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useToast } from "@/context/ToastContext";

export function About() {
  useDocumentTitle("Our story", "Rare3 turns sugarcane bagasse into premium compostable tableware.");
  return (
    <div className="container-x py-6 sm:py-8 md:py-10">
      <Breadcrumbs items={[{ label: "Our story" }]} />
      <div className="mx-auto max-w-3xl">
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.25em] text-leaf dark:text-amber">Why Rare3 exists</p>
        <h1 className="mt-2 font-display text-2xl font-bold leading-tight sm:text-3xl md:text-4xl lg:text-5xl">Rare by design. Renewable by nature.</h1>
        <div className="prose mt-6 space-y-5 leading-relaxed text-ink/75 dark:text-cream/75">
          <p>
            Every year, millions of tonnes of sugarcane bagasse — the fibrous pulp left after crushing — is burned or dumped.
            Rare3 began with a stubborn idea: that this "waste" is actually one of the most beautiful materials on earth.
          </p>
          <p>
            We press it into tableware that is strong enough for a fine-dining kitchen, elegant enough for a wedding
            banquet, and gentle enough to return to the soil after the meal. No plastic, no compromise.
          </p>
          <h2 className="font-display text-2xl font-bold">What makes our tableware different</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li><strong>90%-dried pulp</strong> — a manufacturing process that gives our products up to 6× the shelf life of wet-pulp alternatives, with zero fungus risk.</li>
            <li><strong>Food-safe barriers</strong> — imported oil and water protectives keep hot curries, oily snacks and liquids contained for hours.</li>
            <li><strong>Precision forming</strong> — hydro-pneumatic trimming delivers uniform edges and a consistent ±2 g weight tolerance on every piece.</li>
            <li><strong>Real capacity</strong> — 12 tonnes of daily production across 60+ moulds means bulk orders are never a problem.</li>
          </ul>
          <h2 className="font-display text-2xl font-bold">Our promise</h2>
          <p>
            We export to 30+ countries and serve cafés, caterers, cloud kitchens and schools at home. Wherever your
            table is, we want the plate beneath it to be part of the solution — not the problem.
          </p>
          <blockquote className="rounded-2xl border-l-4 border-amber bg-mint/60 p-5 italic dark:bg-cream/5">
            "Every meal deserves sustainability — and sustainability deserves to feel this good."
          </blockquote>
        </div>
      </div>
    </div>
  );
}

export function Contact() {
  useDocumentTitle("Contact us");
  const { toast } = useToast();
  const [form, setForm] = useState({ name: "", email: "", subject: "General inquiry", message: "" });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="container-x py-6 sm:py-8 md:py-10">
      <Breadcrumbs items={[{ label: "Contact" }]} />
      <div className="mx-auto max-w-4xl">
        <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl md:text-4xl">Let's talk tableware</h1>
        <p className="mt-2 text-ink/60 dark:text-cream/60">Bulk pricing, custom moulds, export inquiries or a simple hello — we reply within one business day.</p>

        <div className="mt-8 grid gap-8 md:grid-cols-[1fr_320px]">
          <form
            className="card space-y-4 p-6"
            onSubmit={(e) => {
              e.preventDefault();
              toast("Message sent — we'll be in touch!", "success");
              setForm({ name: "", email: "", subject: "General inquiry", message: "" });
            }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name"><Input required value={form.name} onChange={set("name")} /></Field>
              <Field label="Email"><Input type="email" required value={form.email} onChange={set("email")} /></Field>
            </div>
            <Field label="Subject">
              <select className="input" value={form.subject} onChange={set("subject")}>
                {["General inquiry", "B2B / bulk order", "Custom product", "Export inquiry", "Order support"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Message"><Textarea required value={form.message} onChange={set("message")} /></Field>
            <Button type="submit">Send message</Button>
          </form>

          <div className="space-y-4">
            {[
              ["📞", "Sales & B2B", "+91 90000 00000", "Mon–Sat, 9am–7pm IST"],
              ["✉️", "Email", "hello@rare3.com", "Replies within 24h"],
              ["🏭", "Factory", "Pune, Maharashtra", "Visits by appointment"],
              ["🌐", "Global", "30+ countries", "Export-ready packaging"],
            ].map(([icon, t, v, s]) => (
              <div key={t} className="card flex items-start gap-3 p-4">
                <span className="text-2xl">{icon}</span>
                <div>
                  <p className="text-sm font-bold">{t}</p>
                  <p className="text-sm text-ink/70 dark:text-cream/70">{v}</p>
                  <p className="text-xs text-ink/45 dark:text-cream/45">{s}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="container-x flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="font-display text-6xl sm:text-7xl md:text-8xl font-black text-forest/20 dark:text-cream/15">404</p>
      <h1 className="mt-2 font-display text-xl font-bold sm:text-2xl md:text-3xl">This page composted itself</h1>
      <p className="mt-2 max-w-sm text-sm text-ink/60 dark:text-cream/60">The page you're looking for doesn't exist — but plenty of sustainable tableware does.</p>
      <Link to="/" className="mt-6"><Button>Back to home</Button></Link>
    </div>
  );
}
