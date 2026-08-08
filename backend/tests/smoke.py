"""Quick end-to-end smoke test against a running API (no pytest needed).

Run:  python tests/smoke.py [base_url]
"""
import json
import sys
import time
import urllib.error
import urllib.request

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

print("== catalog ==")
s, cats = call("GET", "/categories")
roots = [c for c in cats if c["parent_id"] is None]
check("categories: 4 roots", len(roots) == 4, f"got {[c['name'] for c in roots]}")

def find_cat(items, slug):
    for c in items:
        if c["slug"] == slug:
            return c
        hit = find_cat(c.get("children", []), slug)
        if hit:
            return hit
    return None

tableware = next((c for c in roots if c["slug"] == "tableware"), None)
plates = find_cat(cats, "plates")
check("plates nested under Tableware", plates is not None and plates["parent_id"] == tableware["id"], str(plates)[:120])

s, home = call("GET", "/products/home")
check("home sections present", s == 200 and all(k in home for k in ("featured", "trending", "bestsellers", "new_arrivals")))

s, search = call("GET", "/products?q=bowl&sort=price_asc&page_size=5")
check("search works", s == 200 and search["total"] > 0 and len(search["items"]) > 0)

s, detail = call("GET", "/products/meadow-6-everyday-plate")
check("product detail with related", s == 200 and len(detail.get("related", [])) > 0 and detail["specifications"] is not None)

s, suggest = call("GET", "/products/suggest?q=clamshell")
check("suggest works", s == 200 and len(suggest) > 0)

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
s, cart = call("POST", "/cart/items", {"product_id": 1, "quantity": 2}, session=sid)
check("guest add to cart", s == 201 and cart["item_count"] == 2, str(cart)[:200])
s, cart = call("PATCH", "/cart/items/1", {"quantity": 4}, session=sid)
check("update quantity", cart["item_count"] == 4)
s, cart = call("POST", "/cart/items", {"product_id": 3, "quantity": 1}, token=token2, session=sid)
check("logged-in cart add", s == 201)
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
s, _ = call("POST", "/wishlist/3", token=token2)
s, wl = call("GET", "/wishlist", token=token2)
check("wishlist add+list", s == 200 and any(p["id"] == 3 for p in wl))
s, rev = call("POST", "/reviews/product/1", {"rating": 5, "title": "Lovely", "body": "Great plates for our café, highly recommend."}, token=token2)
check("create review", s == 201, str(rev)[:200])

print("== admin ==")
s, alogin = call("POST", "/auth/login", {"email": "admin@rare3.com", "password": "admin123"})
check("admin login", s == 200)
atoken = alogin.get("access_token", "")
s, dash = call("GET", "/admin/dashboard", token=atoken)
check("admin dashboard", s == 200 and dash["total_products"] >= 60, str(dash)[:300])
s, prods = call("GET", "/admin/products?page_size=5", token=atoken)
check("admin products list", s == 200 and prods["total"] >= 60)
test_sku = f"R3-TEST-{int(time.time()) % 100000}"
s, created = call("POST", "/admin/products", {
    "name": "Test Plate", "sku": test_sku, "price": 999, "stock": 50, "category_id": 5,
}, token=atoken)
check("admin create product", s == 201, str(created)[:300])
s, orders = call("GET", "/admin/orders", token=atoken)
check("admin orders list", s == 200)
s, upd = call("PATCH", f"/admin/orders/{order_number}/status", {"status": "packed"}, token=atoken)
check("admin order status update", s == 200 and upd["status"] == "packed", str(upd)[:200])
test_coupon = f"T{int(time.time()) % 100000}"
s, coup = call("POST", "/admin/coupons", {"code": test_coupon, "type": "percent", "value": 50, "min_order_amount": 1000}, token=atoken)
check("admin create coupon", s == 201, str(coup)[:200])

print(f"\nRESULT: {passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
