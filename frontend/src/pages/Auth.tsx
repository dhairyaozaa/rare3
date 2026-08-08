import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { authApi } from "@/api";
import { errorMessage } from "@/api/client";
import { Button, Field, Input } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

function AuthShell({ title, sub, children, footer }: { title: string; sub: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="container-x flex min-h-[70vh] items-center justify-center py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-forest font-display text-3xl font-black text-amber">R</span>
          <h1 className="mt-4 font-display text-3xl font-bold">{title}</h1>
          <p className="mt-1 text-sm text-ink/55 dark:text-cream/55">{sub}</p>
        </div>
        <div className="card p-6">{children}</div>
        <div className="mt-4 text-center text-sm text-ink/55 dark:text-cream/55">{footer}</div>
      </div>
    </div>
  );
}

export function Login() {
  useDocumentTitle("Sign in");
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") ?? "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(email, password);
      navigate(next);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      sub="Sign in to manage orders, wishlist and addresses."
      footer={<>New to Rare3? <Link to="/register" className="font-semibold text-leaf hover:underline dark:text-amber">Create an account</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" /></Field>
        <Field label="Password">
          <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
        </Field>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-xs font-medium text-leaf hover:underline dark:text-amber">Forgot password?</Link>
        </div>
        <Button type="submit" loading={busy} className="w-full">Sign in</Button>
        <p className="text-center text-xs text-ink/45 dark:text-cream/45">Demo: demo@rare3.com / customer123</p>
      </form>
    </AuthShell>
  );
}

export function Register() {
  useDocumentTitle("Create account");
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      toast("Passwords do not match", "error");
      return;
    }
    setBusy(true);
    try {
      await register(form.full_name, form.email, form.password, form.phone || undefined);
      navigate("/");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      sub="Join Rare3 — every meal deserves sustainability."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-leaf hover:underline dark:text-amber">Sign in</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name"><Input required value={form.full_name} onChange={set("full_name")} placeholder="Jane Doe" autoComplete="name" /></Field>
        <Field label="Email"><Input type="email" required value={form.email} onChange={set("email")} placeholder="you@example.com" autoComplete="email" /></Field>
        <Field label="Phone (optional)"><Input value={form.phone} onChange={set("phone")} placeholder="+91 …" autoComplete="tel" /></Field>
        <Field label="Password" hint="At least 8 characters">
          <Input type="password" required minLength={8} value={form.password} onChange={set("password")} placeholder="••••••••" autoComplete="new-password" />
        </Field>
        <Field label="Confirm password">
          <Input type="password" required minLength={8} value={form.confirm} onChange={set("confirm")} placeholder="••••••••" autoComplete="new-password" />
        </Field>
        <Button type="submit" loading={busy} className="w-full">Create account</Button>
      </form>
    </AuthShell>
  );
}

export function ForgotPassword() {
  useDocumentTitle("Reset password");
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await authApi.forgot(email);
      setSent(true);
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Forgot password?"
      sub="We'll send you a link to reset it."
      footer={<Link to="/login" className="font-semibold text-leaf hover:underline dark:text-amber">← Back to sign in</Link>}
    >
      {sent ? (
        <div className="py-4 text-center">
          <span className="text-4xl">📬</span>
          <p className="mt-3 text-sm text-ink/70 dark:text-cream/70">
            If an account exists for <strong>{email}</strong>, a reset link has been sent. Check the server console for the demo link.
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></Field>
          <Button type="submit" loading={busy} className="w-full">Send reset link</Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPassword() {
  useDocumentTitle("Reset password");
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast("Missing reset token", "error");
      return;
    }
    if (password !== confirm) {
      toast("Passwords do not match", "error");
      return;
    }
    setBusy(true);
    try {
      await authApi.reset(token, password);
      toast("Password updated — sign in with your new password.", "success");
      navigate("/login");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Choose a new password"
      sub="Make it strong — at least 8 characters."
      footer={<Link to="/login" className="font-semibold text-leaf hover:underline dark:text-amber">← Back to sign in</Link>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="New password"><Input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <Field label="Confirm password"><Input type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
        <Button type="submit" loading={busy} className="w-full">Reset password</Button>
      </form>
    </AuthShell>
  );
}
