"""Core API test suite (pytest + FastAPI TestClient, temp SQLite).

The store seeds NO demo catalog, so these tests create their own
categories/products through the admin API.
"""
import os
import tempfile
import uuid
from pathlib import Path

os.environ["DATABASE_URL"] = f"sqlite:///{Path(tempfile.gettempdir()) / 'rare3_test.db'}"
os.environ["SECRET_KEY"] = "test-secret"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core.database import Base, engine, SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.seed import seed_coupons, seed_users  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def _setup_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_users(db)
        seed_coupons(db)
    finally:
        db.close()
    yield


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


# Cache tokens so the whole suite performs only one real login per user
# (auth endpoints are rate-limited to 10/minute).
_tokens: dict[str, str] = {}


def _login(client: TestClient, email: str, password: str) -> str:
    if email in _tokens:
        return _tokens[email]
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    token = r.json()["access_token"]
    _tokens[email] = token
    return token


def _admin_headers(client: TestClient) -> dict:
    return {"Authorization": f"Bearer {_login(client, 'admin@rare3.com', 'admin123')}"}


def _create_category(client: TestClient, headers: dict, name: str, parent_id: int | None = None) -> dict:
    r = client.post("/api/v1/admin/categories", json={"name": name, "parent_id": parent_id}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def _create_product(
    client: TestClient,
    headers: dict,
    name: str,
    *,
    price: float = 999,
    stock: int = 10,
    category_id: int | None = None,
    sku: str | None = None,
) -> dict:
    r = client.post(
        "/api/v1/admin/products",
        json={
            "name": name,
            "sku": sku or f"T-{uuid.uuid4().hex[:8].upper()}",
            "price": price,
            "stock": stock,
            "category_id": category_id,
        },
        headers=headers,
    )
    assert r.status_code == 201, r.text
    return r.json()


def test_health(client):
    assert client.get("/health").json()["status"] == "ok"


def test_catalog_empty_without_admin(client):
    """A fresh store has no products/categories/brands until the admin adds them."""
    assert client.get("/api/v1/products?page_size=5").json()["total"] == 0
    assert client.get("/api/v1/categories").json() == []
    assert client.get("/api/v1/brands").json() == []


def test_admin_creates_catalog(client):
    """Admin can create categories and products that are visible publicly."""
    headers = _admin_headers(client)
    cat = _create_category(client, headers, "Plates Alpha")
    _create_product(client, headers, "Classic Dinner Plate", category_id=cat["id"])
    _create_product(client, headers, "Party Serving Plate", category_id=cat["id"], stock=0)

    r = client.get("/api/v1/products?page_size=5")
    assert r.status_code == 200
    body = r.json()
    assert body["total"] == 2
    assert len(body["items"]) == 2
    first = body["items"][0]
    assert "final_price" in first and "primary_image" in first
    assert body["items"][0]["category_name"] == "Plates Alpha"


def test_search_and_filters(client):
    headers = _admin_headers(client)
    _create_product(client, headers, "Bowl Alpha Special")
    _create_product(client, headers, "Bowl Beta Special", stock=0)

    r = client.get("/api/v1/products", params={"q": "bowl", "sort": "price_asc"})
    assert r.status_code == 200
    assert r.json()["total"] >= 1

    r2 = client.get("/api/v1/products", params={"in_stock": True})
    assert r2.status_code == 200
    assert all(p["is_in_stock"] for p in r2.json()["items"])


def test_categories_tree(client):
    headers = _admin_headers(client)
    root = _create_category(client, headers, "Root Gamma")
    child = _create_category(client, headers, "Leaf Gamma", parent_id=root["id"])
    cats = client.get("/api/v1/categories").json()
    # other tests may have created categories earlier in this shared session DB
    root_node = next(c for c in cats if c["id"] == root["id"])
    assert root_node["parent_id"] is None
    assert [c["id"] for c in root_node["children"]] == [child["id"]]


def test_auth_flow(client):
    email = "pytest-user@rare3.com"
    r = client.post("/api/v1/auth/register", json={"full_name": "Pytest User", "email": email, "password": "password123"})
    assert r.status_code == 201, r.text
    token = r.json()["access_token"]
    me = client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    assert me.json()["email"] == email
    # duplicate register rejected
    assert client.post("/api/v1/auth/register", json={"full_name": "X Y", "email": email, "password": "password123"}).status_code == 409
    # bad login rejected
    assert client.post("/api/v1/auth/login", json={"email": email, "password": "nope"}).status_code == 401


def test_cart_and_checkout_cod(client):
    token = _login(client, "demo@rare3.com", "customer123")
    h = {"Authorization": f"Bearer {token}", "X-Session-Id": "pytest-session"}
    product = _create_product(client, _admin_headers(client), "Cart Product Delta", stock=50)
    product_id = product["id"]

    r = client.post("/api/v1/cart/items", json={"product_id": product_id, "quantity": 2}, headers=h)
    assert r.status_code == 201
    assert r.json()["item_count"] == 2

    r = client.post(
        "/api/v1/orders/checkout",
        json={
            "shipping_address": {"full_name": "Pytest", "phone": "+91 11111 11111", "line1": "1 Test Lane", "city": "Pune", "state": "MH", "postal_code": "411001", "country": "India"},
            "payment_method": "cod",
        },
        headers=h,
    )
    assert r.status_code == 201, r.text
    order = r.json()
    assert order["status"] == "confirmed"
    assert order["grand_total"] > 0

    # inventory was deducted and synced back to Product.stock
    prod = client.get(f"/api/v1/admin/products/{product_id}", headers=_admin_headers(client)).json()
    assert prod["stock"] == 48


def test_coupon_and_admin(client):
    r = client.post("/api/v1/coupons/validate", json={"code": "WELCOME10", "subtotal": 5000})
    assert r.status_code == 200
    assert r.json()["discount"] == 500

    token = _login(client, "admin@rare3.com", "admin123")
    h = {"Authorization": f"Bearer {token}"}
    dash = client.get("/api/v1/admin/dashboard", headers=h)
    assert dash.status_code == 200
    assert dash.json()["total_products"] >= 1

    # non-admin blocked
    customer = _login(client, "demo@rare3.com", "customer123")
    assert client.get("/api/v1/admin/dashboard", headers={"Authorization": f"Bearer {customer}"}).status_code == 403


def test_coupon_usage_limit_enforced(client):
    """Coupon used_count must increment on checkout and usage_limit must be enforced."""
    token = _login(client, "demo@rare3.com", "customer123")
    h = {"Authorization": f"Bearer {token}"}
    admin = _login(client, "admin@rare3.com", "admin123")
    ah = {"Authorization": f"Bearer {admin}"}
    r = client.post("/api/v1/admin/coupons", json={"code": "ONCE", "type": "percent", "value": 10, "min_order_amount": 0, "usage_limit": 1}, headers=ah)
    assert r.status_code == 201, r.text

    product_id = _create_product(client, ah, "Coupon Product Epsilon", stock=50)["id"]
    addr = {"full_name": "P", "phone": "+91 1", "line1": "1 L", "city": "P", "state": "S", "postal_code": "1", "country": "India"}
    for i in range(2):
        client.post("/api/v1/cart/items", json={"product_id": product_id, "quantity": 1}, headers=h)
        r = client.post(
            "/api/v1/orders/checkout",
            json={"shipping_address": addr, "payment_method": "cod", "coupon_code": "ONCE"},
            headers=h,
        )
        if i == 0:
            assert r.status_code == 201, r.text
            assert r.json()["discount"] > 0
        else:
            assert r.status_code == 400, f"expected usage limit hit, got {r.status_code} {r.text}"


def test_reviews(client):
    token = _login(client, "demo@rare3.com", "customer123")
    h = {"Authorization": f"Bearer {token}"}
    pid = _create_product(client, _admin_headers(client), "Review Product Zeta")["id"]
    r = client.post(f"/api/v1/reviews/product/{pid}", json={"rating": 5, "body": "Great product, highly recommend."}, headers=h)
    assert r.status_code == 201, r.text
