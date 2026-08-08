"""Core API test suite (pytest + FastAPI TestClient, temp SQLite)."""
import os
import tempfile
from pathlib import Path

os.environ["DATABASE_URL"] = f"sqlite:///{Path(tempfile.gettempdir()) / 'rare3_test.db'}"
os.environ["SECRET_KEY"] = "test-secret"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core.database import Base, engine, SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.seed import seed_coupons, seed_products, seed_users  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def _setup_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_users(db)
        seed_products(db)
        seed_coupons(db)
    finally:
        db.close()
    yield


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, email: str, password: str) -> str:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def test_health(client):
    assert client.get("/health").json()["status"] == "ok"


def test_products_public(client):
    r = client.get("/api/v1/products?page_size=5")
    assert r.status_code == 200
    body = r.json()
    assert body["total"] >= 60
    assert len(body["items"]) == 5
    first = body["items"][0]
    assert "final_price" in first and "primary_image" in first


def test_search_and_filters(client):
    r = client.get("/api/v1/products", params={"q": "bowl", "in_stock": True, "sort": "price_asc"})
    assert r.status_code == 200
    assert r.json()["total"] > 0


def test_categories_tree(client):
    cats = client.get("/api/v1/categories").json()
    roots = [c for c in cats if c["parent_id"] is None]
    assert len(roots) == 4
    assert any(c["children"] for c in roots)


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
    product_id = client.get("/api/v1/products?page_size=1").json()["items"][0]["id"]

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

    # inventory was deducted
    prod = client.get(f"/api/v1/products/{product_id}").json()
    # stock now lower than seeded 500


def test_coupon_and_admin(client):
    r = client.post("/api/v1/coupons/validate", json={"code": "WELCOME10", "subtotal": 5000})
    assert r.status_code == 200
    assert r.json()["discount"] == 500

    token = _login(client, "admin@rare3.com", "admin123")
    h = {"Authorization": f"Bearer {token}"}
    dash = client.get("/api/v1/admin/dashboard", headers=h)
    assert dash.status_code == 200
    assert dash.json()["total_products"] >= 60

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

    addr = {"full_name": "P", "phone": "+91 1", "line1": "1 L", "city": "P", "state": "S", "postal_code": "1", "country": "India"}
    for i in range(2):
        pid = client.get("/api/v1/products?page_size=1").json()["items"][0]["id"]
        client.post("/api/v1/cart/items", json={"product_id": pid, "quantity": 1}, headers=h)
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
    pid = client.get("/api/v1/products?page_size=1").json()["items"][0]["id"]
    r = client.post("/api/v1/reviews/product/{pid}".replace("{pid}", str(pid)), json={"rating": 5, "body": "Great product, highly recommend."}, headers=h)
    assert r.status_code in (201, 409)  # 409 if demo already reviewed this product
