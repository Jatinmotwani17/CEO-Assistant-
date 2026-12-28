from datetime import timedelta

from sqlalchemy import select

from app import models
from app.main import api as api_router
from tests.conftest import login_client

PATH_FILL = {
    "source_id:path": "E042",
    "key": "vikram",
    "email_id": "E042",
    "thread_id": "T-VAJRA-QPR",
    "meeting_id": "M2",
    "chat_ref": "dm_arvind",
    "sms_id": "S019",
    "call_id": "CL001",
    "event_id": "C036",
    "task_id": "TK001",
    "thread_ref": "MT_HARTMANN_PRICE",
    "deadline_id": "DT_HARTMANN",
    "risk_id": "RK_VAJRA_AUDIT",
    "briefing_id": "BG005",
    "sop_id": "SOP-DIE-LIFE",
    "competitor_id": "CMP-01",
    "update_id": "CU01",
    "source_id": "E042",
}


def _fill_path(path: str) -> str:
    for key, value in PATH_FILL.items():
        path = path.replace("{" + key + "}", value)
    return path


def test_every_api_endpoint_rejects_unauthenticated_requests(client):
    checked = 0
    for route in api_router.routes:
        path = getattr(route, "path", "")
        if not path.startswith("/api/v1") or path == "/api/v1/auth/login":
            continue
        methods = set(getattr(route, "methods", set())) - {"HEAD", "OPTIONS"}
        for method in methods:
            url = _fill_path(path)
            kwargs = {}
            if path == "/api/v1/tasks" and method == "POST":
                kwargs["json"] = {"email_id": "E024"}
            elif path.endswith("/status") and method == "PATCH":
                kwargs["json"] = {"status": "in_progress"}
            elif path.endswith("/reply") and method == "PATCH":
                kwargs["json"] = {"text": "blocked request"}
            response = client.request(method, url, **kwargs)
            assert response.status_code == 401, f"{method} {url} returned {response.status_code}"
            body = response.json()
            assert body["error"]["code"] in {"not_authenticated", "session_expired"}
            checked += 1
    assert checked >= 45, f"expected broad endpoint coverage, checked {checked}"
    assert checked == len([r for r in api_router.routes if r.path != "/api/v1/auth/login"])


def test_wrong_password_fails_and_password_is_argon2(client, db_session, settings):
    response = login_client(client, password="wrong-password-123", set_csrf=False)
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "invalid_credentials"
    assert "aravali_session" not in response.cookies

    user = db_session.scalar(select(models.User).where(models.User.email == settings.ceo_email.lower()))
    assert user is not None
    assert user.password_hash.startswith("$argon2")
    assert user.password_hash != settings.ceo_password
    assert db_session.query(models.User).count() == 1


def test_login_cookie_session_csrf_logout(client, settings):
    response = login_client(client, set_csrf=False)
    assert response.status_code == 200
    body = response.json()
    assert body["user"]["email"] == settings.ceo_email.lower()
    assert body["demo_today"] == "2026-11-30"
    assert body["csrf_token"]
    set_cookie = response.headers.get("set-cookie", "")
    assert "HttpOnly" in set_cookie
    assert "SameSite=lax" in set_cookie.lower() or "samesite=lax" in set_cookie.lower()
    raw_cookie = response.cookies.get(settings.session_cookie_name)
    assert raw_cookie

    session = client.get("/api/v1/auth/session")
    assert session.status_code == 200
    assert session.json()["authenticated"] is True
    assert session.json()["csrf_token"] == body["csrf_token"]

    # Mutation without CSRF is rejected and leaves data untouched.
    no_csrf = client.patch(
        "/api/v1/mail-threads/MT_HARTMANN_PRICE/reply",
        json={"text": "must not save"},
    )
    assert no_csrf.status_code == 403
    assert no_csrf.json()["error"]["code"] == "csrf_failed"
    thread_after = client.get("/api/v1/mail-threads/MT_HARTMANN_PRICE").json()
    assert thread_after["replyState"]["text"] != "must not save"

    logout_no_csrf = client.post("/api/v1/auth/logout")
    assert logout_no_csrf.status_code == 403

    logout = client.post(
        "/api/v1/auth/logout",
        headers={"X-CSRF-Token": body["csrf_token"]},
    )
    assert logout.status_code == 200
    assert logout.json() == {"ok": True}
    assert client.get("/api/v1/auth/session").status_code == 401

    # Replaying the old raw cookie after logout is rejected as well.
    replay = client.get("/api/v1/auth/session", cookies={settings.session_cookie_name: raw_cookie})
    assert replay.status_code == 401


def test_expired_session_is_rejected(api, db_session):
    session_row = db_session.scalar(select(models.Session))
    assert session_row is not None
    session_row.expires_at = session_row.expires_at - timedelta(hours=24)
    db_session.commit()
    response = api.get("/api/v1/auth/session")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "session_expired"
