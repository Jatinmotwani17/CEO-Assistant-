from __future__ import annotations

import os
from pathlib import Path
from types import SimpleNamespace

import psycopg
import pytest
from alembic import command
from alembic.config import Config
from dotenv import dotenv_values
from sqlalchemy.engine import make_url

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
DATA_DIR = REPO_ROOT / "frontend" / "src" / "data"

_file_env = dotenv_values(BACKEND_DIR / ".env")
TEST_DATABASE_URL = (
    os.environ.get("TEST_DATABASE_URL")
    or _file_env.get("TEST_DATABASE_URL")
    or "postgresql+psycopg://aravali:aravali_local_dev_pw@localhost:5433/aravali_ceo_test"
)
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["APP_ENV"] = "test"
os.environ.setdefault("CEO_EMAIL", _file_env.get("CEO_EMAIL") or "vikram.shekhawat@aravaliforge.example")
os.environ.setdefault("CEO_PASSWORD", _file_env.get("CEO_PASSWORD") or "pytest-ceo-password")
os.environ.setdefault("CEO_NAME", _file_env.get("CEO_NAME") or "Vikram Shekhawat")
os.environ.setdefault("CEO_TITLE", _file_env.get("CEO_TITLE") or "MD & CEO")
os.environ.setdefault("DEMO_TODAY", _file_env.get("DEMO_TODAY") or "2026-11-30")
os.environ.setdefault("COOKIE_SECURE", "false")


def _ensure_test_database() -> None:
    url = make_url(TEST_DATABASE_URL)
    database = url.database or "aravali_ceo_test"
    with psycopg.connect(
        host=url.host or "localhost",
        port=url.port or 5432,
        user=url.username or "aravali",
        password=url.password or "",
        dbname="postgres",
        autocommit=True,
    ) as conn:
        exists = conn.execute(
            "SELECT 1 FROM pg_database WHERE datname = %s", (database,)
        ).fetchone()
        if not exists:
            conn.execute(f'CREATE DATABASE "{database}"')


def _run_migrations() -> None:
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    config.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
    command.upgrade(config, "head")


@pytest.fixture(scope="session", autouse=True)
def prepared_database():
    _ensure_test_database()
    _run_migrations()

    from app.config import get_settings
    from app.db import SessionLocal
    from app.import_data import reset_demo
    from app.cli import seed_ceo_user

    settings = get_settings()
    with SessionLocal() as session:
        reset_demo(session, DATA_DIR)
        seed_ceo_user(session, settings)
    yield


@pytest.fixture(autouse=True)
def clean_db(prepared_database):
    from app.db import SessionLocal
    from app.import_data import reset_demo

    with SessionLocal() as session:
        reset_demo(session, DATA_DIR)
    yield


@pytest.fixture
def data_dir() -> Path:
    return DATA_DIR


@pytest.fixture
def settings():
    from app.config import get_settings

    return get_settings()


@pytest.fixture
def db_session():
    from app.db import SessionLocal

    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client():
    from fastapi.testclient import TestClient
    from app.main import app

    with TestClient(app) as test_client:
        yield test_client


def login_client(client, email: str | None = None, password: str | None = None, set_csrf: bool = True):
    from app.config import get_settings

    settings = get_settings()
    response = client.post(
        "/api/v1/auth/login",
        json={"email": email or settings.ceo_email, "password": password or settings.ceo_password},
    )
    if response.status_code == 200 and set_csrf:
        client.headers["X-CSRF-Token"] = response.json()["csrf_token"]
    return response


@pytest.fixture
def api(client):
    response = login_client(client)
    assert response.status_code == 200, response.text
    return client
