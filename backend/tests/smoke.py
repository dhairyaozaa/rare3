"""Quick end-to-end smoke test against a running API (no pytest needed).

Run:  python tests/smoke.py [base_url]

The store seeds no demo catalog, so this test creates its own category and
product through the admin API and verifies the full flow.
"""
import json
import sys
import time
import urllib.error
import urllib.request
import uuid

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8010"
API = f"{BASE}/api/v1"

passed = 0
failed = 0


def call(method: str, path: str, body=None, token: str | None = None, session: str | None = None) -> tuple[int, any]:
    data = json.dumps(body).encode() if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if session:
        headers["X-Session-Id"] = session
    req = urllib.request.Request(API + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            return resp.status, json.loads(resp.read().decode() or "null")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "null")


def check(name: str, cond: bool, extra: str = "") -> None:
    global passed, failed
    if cond:
        passed += 1
        print(f"  PASS  {name}")
    else:
        failed += 1
        print(f"  FAIL  {name} {extra}")


print("== health ==")
try:
    with urllib.request.urlopen(BASE + "/health") as resp:
        s = resp.status
    print("health OK" if s == 200 else f"health FAILED: {s}")
except Exception as e:
    print(f"health FAILED: {e}")
    sys.exit(1)

print("== admin catalog management ==")
s, alogin = call("POST", "/auth/login", {"email": "admin@rare3.com", "password": "admin123"})
check("admin login", s == 200, str(alogin)[:200])
atoken = alogin.get("access_token", "")

uniq = f"{int(time.time()) % 100000}-{uuid.uuid4().hex[:4]}"
s, cat = call("POST", "/admin/categories", {"name": f"Smoke Cat {uniq}"}, token=atoken)
check("admin create category", s == 201, str(cat)[:200])
cat_id = cat.get("id")

test_sku = f"R3-TEST-{uniq}"
s, prod = call("POST", "/admin/products", {"name": "Smoke Test Plate", "sku": test_sku, "price": 999, "stock": 50, "category_id": cat_id}, token=atoken)
check("admin create product", s == 201, str(prod)[:200])
pid = prod.get("id")
slug = prod.get("slug", "")

s, detail = call("GET", f"/products/{slug}")
check("product visible publicly", s == 200 and detail.get("id") == pid, str(detail)[:200])

s, search = call("GET", "/products?q=Smoke&sort=price_asc&page_size=5")
check("search finds created product", s == 200 and search["total"] >= 1, str(search)[:200])

s, suggest = call("GET", "/products/suggest?q=Smoke")
check("suggest works", s == 200 and len(suggest) >= 1, str(suggest)[:200])

s, home = call("GET", "/products/home")
check("home sections present", s == 200 and all(k in home for k in ("featured", "trending", "bestsellers", "new_arrivals")), str(home)[:200])

print("== auth ==")
s, login = call("POST", "/auth/login", {"email": "demo@rare3.com", "password": "customer123"})
check("demo login", s == 200 and "access_token" in login, str(login)[:200])
token = login.get("access_token", "")

s, bad = call("POST", "/auth/login", {"email": "demo@rare3.com", "password": "wrong"})
check("bad password rejected", s == 401)

unique = f"smoke{int(time.time())}@rare3.com"
s, reg = call("POST", "/auth/register", {"full_name": "Smoke Tester", "email": unique, "password": "smoke1234"})
check("register new user", s == 201, str(reg)[:200])
token2 = reg.get("access_token", "")

print("== cart (guest) ==")
sid = "smoke-session-1"
s, cart = call("POST", "/cart/items", {"product_id": pid, "quantity": 2}, session=sid)
check("guest add to cart", s == 201 and cart["item_count"] == 2, str(cart)[:200])
s, cart = call("PATCH", f"/cart/items/{pid}", {"quantity": 4}, session=sid)
check("update quantity", cart["item_count"] == 4, str(cart)[:200])
s, cart = call("POST", "/cart/items", {"product_id": pid, "quantity": 1}, token=token2, session=sid)
check("logged-in cart add", s == 201, str(cart)[:200])
s, merged = call("POST", "/cart/merge", {"session_id": sid}, token=token2)
check("guest cart merged", merged["item_count"] >= 2, str(merged)[:200])

print("== coupons ==")
s, coupon = call("POST", "/coupons/validate", {"code": "WELCOME10", "subtotal": 5000})
check("coupon validates", s == 200 and coupon["discount"] == 500, str(coupon))

print("== checkout (COD) ==")
checkout_body = {
    "shipping_address": {
        "full_name": "Smoke Tester",
        "phone": "+91 90000 00000",
        "line1": "42 Green Lane",
        "city": "Mumbai",
        "state": "MH",
        "postal_code": "400001",
        "country": "India",
    },
    "coupon_code": "WELCOME10",
    "payment_method": "cod",
}
s, order = call("POST", "/orders/checkout", checkout_body, token=token2)
check("COD checkout", s == 201 and order["status"] == "confirmed", str(order)[:300])
order_number = order.get("order_number", "")
check("order totals sane", order["grand_total"] > 0 and 0 < order["discount"] <= 500, f"discount={order.get('discount')} total={order.get('grand_total')}")

s, mine = call("GET", "/orders/me", token=token2)
check("order history", s == 200 and mine["total"] >= 1, str(mine)[:200])

req = urllib.request.Request(API + f"/orders/{order_number}/invoice", headers={"Authorization": f"Bearer {token2}"})
try:
    with urllib.request.urlopen(req) as resp:
        s_inv = resp.status
    check("invoice endpoint", s_inv == 200)
except urllib.error.HTTPError as e:
    check("invoice endpoint", False, str(e))

print("== wishlist & reviews ==")
s, _ = call("POST", f"/wishlist/{pid}", token=token2)
s, wl = call("GET", "/wishlist", token=token2)
check("wishlist add+list", s == 200 and any(p["id"] == pid for p in wl))
s, rev = call("POST", f"/reviews/product/{pid}", {"rating": 5, "title": "Lovely", "body": "Great plates for our café, highly recommend."}, token=token2)
check("create review", s == 201, str(rev)[:200])

print("== admin ==")
s, dash = call("GET", "/admin/dashboard", token=atoken)
check("admin dashboard", s == 200 and dash["total_products"] >= 1, str(dash)[:300])
s, prods = call("GET", "/admin/products?page_size=5", token=atoken)
check("admin products list", s == 200 and prods["total"] >= 1)
s, orders = call("GET", "/admin/orders", token=atoken)
check("admin orders list", s == 200)
s, upd = call("PATCH", f"/admin/orders/{order_number}/status", {"status": "packed"}, token=atoken)
check("admin order status update", s == 200 and upd["status"] == "packed", str(upd)[:200])
test_coupon = f"T{uniq}"
s, coup = call("POST", "/admin/coupons", {"code": test_coupon, "type": "percent", "value": 50, "min_order_amount": 1000}, token=atoken)
check("admin create coupon", s == 201, str(coup)[:200])

print(f"\nRESULT: {passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
