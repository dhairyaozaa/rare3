import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { AdminLayout } from "@/admin/AdminLayout";
import { AdminCategories } from "@/admin/AdminCategories";
import { AdminCoupons } from "@/admin/AdminCoupons";
import { AdminOrders } from "@/admin/AdminOrders";
import { AdminProducts } from "@/admin/AdminProducts";
import { AdminReviews } from "@/admin/AdminReviews";
import { AdminUsers } from "@/admin/AdminUsers";
import { Dashboard } from "@/admin/Dashboard";
import { Layout } from "@/components/layout/Layout";
import { Spinner } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { Account } from "@/pages/Account";
import { ForgotPassword, Login, Register, ResetPassword } from "@/pages/Auth";
import { Cart } from "@/pages/Cart";
import { Checkout } from "@/pages/Checkout";
import { Home } from "@/pages/Home";
import { OrderDetail } from "@/pages/OrderDetail";
import { Orders } from "@/pages/Orders";
import { ProductDetail } from "@/pages/ProductDetail";
import { Shop } from "@/pages/Shop";
import { About, Contact, NotFound } from "@/pages/Static";
import { Wishlist } from "@/pages/Wishlist";

function Protected({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { user, loading, isAdmin } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner className="h-8 w-8 text-leaf" />
      </div>
    );
  }
  if (!user) {
    // Router paths are relative to the basename (e.g. "/rare3" on GitHub
    // Pages), so strip it before putting the redirect target into the URL.
    const basename = import.meta.env.BASE_URL.replace(/\/$/, "");
    const next =
      basename && window.location.pathname.startsWith(basename)
        ? window.location.pathname.slice(basename.length) || "/"
        : window.location.pathname;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  if (admin && !isAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="shop" element={<Shop />} />
        <Route path="product/:slug" element={<ProductDetail />} />
        <Route path="cart" element={<Cart />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route path="account" element={<Protected><Account /></Protected>} />
        <Route path="orders" element={<Protected><Orders /></Protected>} />
        <Route path="order/:orderNumber" element={<Protected><OrderDetail /></Protected>} />
        <Route path="wishlist" element={<Protected><Wishlist /></Protected>} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route path="/admin" element={<Protected admin><AdminLayout /></Protected>}>
        <Route index element={<Dashboard />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="coupons" element={<AdminCoupons />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="reviews" element={<AdminReviews />} />
      </Route>
    </Routes>
  );
}
