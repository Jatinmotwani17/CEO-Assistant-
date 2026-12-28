from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from app import models
from app.main import app
from tests.conftest import login_client


def pending_count(client):
    threads = client.get("/api/v1/mail-threads").json()
    return len([t for t in threads if t["needsCeoDecision"] and not t["decisionCleared"]])


def thread_by_id(client, thread_id):
    response = client.get("/api/v1/mail-threads", params={})
    return next(t for t in response.json() if t["id"] == thread_id)


def test_reply_and_task_rules_survive_restart(api):
    assert pending_count(api) == 3

    # Hartmann reply approval clears its decision; editing returns it to draft and restores.
    approved = api.post("/api/v1/mail-threads/MT_HARTMANN_PRICE/reply/approve")
    assert approved.status_code == 200
    thread = approved.json()["thread"]
    assert thread["replyState"]["status"] == "approved-demo"
    assert thread["decisionCleared"] is True
    assert thread["decisionClearedBy"] == "reply"
    assert pending_count(api) == 2

    edited = api.patch(
        "/api/v1/mail-threads/MT_HARTMANN_PRICE/reply",
        json={"text": "Edited Hartmann draft, demo only."},
    )
    assert edited.status_code == 200
    thread = edited.json()["thread"]
    assert thread["replyState"] == {"status": "draft", "text": "Edited Hartmann draft, demo only."}
    assert thread["decisionCleared"] is False
    assert pending_count(api) == 3

    # Approving steel or MPCB replies must NOT clear those decisions.
    for thread_id in ("MT_STEEL", "MT_MPCB"):
        res = api.post(f"/api/v1/mail-threads/{thread_id}/reply/approve")
        assert res.status_code == 200
        data = res.json()["thread"]
        assert data["replyState"]["status"] == "approved-demo"
        assert data["decisionCleared"] is False
    assert pending_count(api) == 3

    # Steel clears only when TK005 is Done; reopening restores it.
    res = api.patch("/api/v1/tasks/TK005/status", json={"status": "done"})
    assert res.status_code == 200
    assert res.json()["task"]["status"] == "done"
    steel = thread_by_id(api, "MT_STEEL")
    assert steel["decisionCleared"] is True
    assert steel["decisionClearedBy"] == "task"
    assert pending_count(api) == 2
    res = api.patch("/api/v1/tasks/TK005/status", json={"status": "in_progress"})
    assert res.status_code == 200
    assert thread_by_id(api, "MT_STEEL")["decisionCleared"] is False
    assert pending_count(api) == 3

    # MPCB clears only when TK002 is Done; reopening restores it.
    res = api.patch("/api/v1/tasks/TK002/status", json={"status": "done"})
    assert res.status_code == 200
    mpcb = thread_by_id(api, "MT_MPCB")
    assert mpcb["decisionCleared"] is True
    assert mpcb["decisionClearedBy"] == "task"
    assert pending_count(api) == 2
    res = api.patch("/api/v1/tasks/TK002/status", json={"status": "not_started"})
    assert res.status_code == 200
    assert thread_by_id(api, "MT_MPCB")["decisionCleared"] is False
    assert pending_count(api) == 3

    # Mutations and audit records survive a fresh app client (restart simulation).
    from app.db import engine

    engine.dispose()
    with TestClient(app) as fresh:
        login = login_client(fresh)
        assert login.status_code == 200
        fresh_steel = thread_by_id(fresh, "MT_STEEL")
        fresh_hartmann = thread_by_id(fresh, "MT_HARTMANN_PRICE")
        assert fresh_steel["replyState"]["status"] == "approved-demo"
        assert fresh_hartmann["replyState"]["text"] == "Edited Hartmann draft, demo only."
        assert fresh.get("/api/v1/tasks/TK002").json()["status"] == "not_started"

        logs = fresh.get("/api/v1/audit-logs").json()
        actions = [entry["action"] for entry in logs]
        assert actions.count("reply.approve") >= 3
        assert actions.count("reply.edit") == 1
        assert actions.count("task.status") >= 4
        assert all(entry["actor_user_id"] is not None for entry in logs)
        assert all(entry["created_at"] for entry in logs)
        edit_log = next(entry for entry in logs if entry["action"] == "reply.edit")
        assert edit_log["entity_id"] == "MT_HARTMANN_PRICE"
        assert edit_log["old_value"]["status"] == "approved-demo"
        assert edit_log["new_value"] == {"status": "draft", "text": "Edited Hartmann draft, demo only."}
        status_log = next(
            entry
            for entry in logs
            if entry["action"] == "task.status"
            and entry["old_value"] == {"status": "in_progress"}
            and entry["new_value"] == {"status": "done"}
        )
        assert status_log["entity_id"] == "TK005"


def test_task_creation_and_status_rules(api, db_session):
    before = api.get("/api/v1/tasks").json()
    statuses_before = {task["task_id"]: task["status"] for task in before}

    created = api.post(
        "/api/v1/tasks",
        json={"email_id": "E024", "title": "Follow up WIFA invitation", "owner_key": "vikram"},
    )
    assert created.status_code == 201
    task = created.json()["task"]
    assert task["task_id"] == "TK101"
    assert task["status"] == "not_started"
    assert task["ownerKey"] == "vikram"
    assert task["sourceIds"] == ["E024"]
    assert "E024" in task["relatedIds"]
    assert task["demo"] is True
    assert task["createdFrom"] == {"type": "email", "id": "E024", "threadId": "T-WIFA"}

    # Creating a task never changes other task statuses or auto-completes the new one.
    after = api.get("/api/v1/tasks").json()
    assert len(after) == len(before) + 1
    new_task = next(t for t in after if t["task_id"] == "TK101")
    assert new_task["status"] == "not_started"
    for task_id, status in statuses_before.items():
        assert next(t for t in after if t["task_id"] == task_id)["status"] == status

    # Second created task gets TK102.
    created_two = api.post("/api/v1/tasks", json={"email_id": "E001"})
    assert created_two.status_code == 201
    assert created_two.json()["task"]["task_id"] == "TK102"
    assert created_two.json()["task"]["status"] == "not_started"
    assert created_two.json()["task"]["ownerKey"] == "prakash"

    # Done only by explicit request; reopen works and both are audited.
    done = api.patch("/api/v1/tasks/TK101/status", json={"status": "done"})
    assert done.status_code == 200
    assert done.json()["task"]["status"] == "done"
    assert done.json()["task"].get("proofSourceId") is None
    reopened = api.patch("/api/v1/tasks/TK101/status", json={"status": "in_progress"})
    assert reopened.status_code == 200
    assert reopened.json()["task"]["status"] == "in_progress"

    # Same-status request is a no-op and adds no audit entry.
    logs_before_noop = len(api.get("/api/v1/audit-logs").json())
    same = api.patch("/api/v1/tasks/TK101/status", json={"status": "in_progress"})
    assert same.status_code == 200
    assert len(api.get("/api/v1/audit-logs").json()) == logs_before_noop

    logs = api.get("/api/v1/audit-logs").json()
    create_logs = [entry for entry in logs if entry["action"] == "task.create"]
    assert len(create_logs) == 2
    assert create_logs[0]["old_value"] is None
    assert create_logs[0]["new_value"]["task_id"] == "TK102"
    status_logs = sorted(
        [entry for entry in logs if entry["action"] == "task.status" and entry["entity_id"] == "TK101"],
        key=lambda entry: entry["id"],
    )
    assert [entry["new_value"]["status"] for entry in status_logs] == ["done", "in_progress"]
    assert status_logs[0]["old_value"] == {"status": "not_started"}
    assert status_logs[1]["old_value"] == {"status": "done"}

    # New source lookup resolves the created task.
    source = api.get("/api/v1/sources/TK101")
    assert source.status_code == 200
    assert source.json()["task_id"] == "TK101"

    # Seed proof-backed Done tasks stay Done; no other seeds became Done.
    assert api.get("/api/v1/tasks/TK009").json()["status"] == "done"
    assert api.get("/api/v1/tasks/TK012").json()["status"] == "done"
    assert api.get("/api/v1/tasks/TK012").json()["proofSourceId"] == "E035"

    # Validation errors are consistent and do not echo secrets.
    missing = api.post("/api/v1/tasks", json={"email_id": "E999"})
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "not_found"
    bad_status = api.patch("/api/v1/tasks/TK101/status", json={"status": "maybe"})
    assert bad_status.status_code == 422
    assert bad_status.json()["error"]["code"] == "validation_error"
    bad_date = api.post("/api/v1/tasks", json={"email_id": "E024", "due_date": "tomorrow"})
    assert bad_date.status_code == 422
    assert bad_date.json()["error"]["code"] == "invalid_due_date"
    bad_owner = api.post("/api/v1/tasks", json={"email_id": "E024", "owner_key": "nobody"})
    assert bad_owner.status_code == 422
    assert bad_owner.json()["error"]["code"] == "invalid_owner"
    assert "secret-password" not in api.post(
        "/api/v1/auth/login", json={"email": "bad", "password": "secret-password"}
    ).text


def test_audit_log_is_append_only_in_database(api, db_session):
    api.patch("/api/v1/tasks/TK002/status", json={"status": "done"})
    assert db_session.query(models.AuditLog).count() == 1
    with pytest_raises_db_error():
        db_session.execute(text("UPDATE audit_logs SET action = 'tampered'"))
    db_session.rollback()
    with pytest_raises_db_error():
        db_session.execute(text("DELETE FROM audit_logs"))
    db_session.rollback()
    assert db_session.query(models.AuditLog).count() == 1
    assert db_session.query(models.AuditLog).one().action == "task.status"


class pytest_raises_db_error:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        if exc_type is None:
            raise AssertionError("expected append-only database error")
        return issubclass(exc_type, DBAPIError)
