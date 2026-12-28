import builtins
import json
import shutil

import pytest
from sqlalchemy import select

from app import models
from app.cli import main as cli_main
from app.import_data import ImportValidationError, run_import, table_counts


def test_import_twice_is_idempotent_and_preserves_user_changes(api, db_session, data_dir):
    initial_counts = table_counts(db_session)
    run_import(db_session, data_dir)
    assert table_counts(db_session) == initial_counts

    # Saved reply edit, task status change and a mail-created task.
    reply = api.patch(
        "/api/v1/mail-threads/MT_HARTMANN_PRICE/reply",
        json={"text": "Custom saved reply that must survive re-import."},
    )
    assert reply.status_code == 200
    status = api.patch("/api/v1/tasks/TK002/status", json={"status": "done"})
    assert status.status_code == 200
    created = api.post("/api/v1/tasks", json={"email_id": "E024"})
    assert created.status_code == 201
    task_id = created.json()["task"]["task_id"]
    assert task_id == "TK101"

    before_second_import = table_counts(db_session)
    before_second_import["tasks"] = before_second_import["tasks"] + 0
    run_import(db_session, data_dir)
    assert table_counts(db_session) == before_second_import

    db_session.expire_all()
    assert db_session.get(models.Task, "TK002").status == "done"
    assert db_session.get(models.Task, "TK101") is not None
    assert db_session.get(models.ReplyState, "MT_HARTMANN_PRICE").text == (
        "Custom saved reply that must survive re-import."
    )
    assert db_session.get(models.Task, "TK001").status == "not_started"


def test_import_fails_clearly_on_unknown_link_without_writing(db_session, data_dir, tmp_path):
    broken = tmp_path / "data"
    shutil.copytree(data_dir, broken)
    tasks_path = broken / "tasks.json"
    tasks = json.loads(tasks_path.read_text(encoding="utf-8"))
    tasks[0]["relatedIds"].append("E999")
    tasks_path.write_text(json.dumps(tasks, indent=2), encoding="utf-8")

    before = table_counts(db_session)
    with pytest.raises(ImportValidationError) as excinfo:
        run_import(db_session, broken)
    message = str(excinfo.value)
    assert "E999" in message
    assert "unknown ID" in message
    assert table_counts(db_session) == before

    missing = tmp_path / "missing-directory"
    with pytest.raises(ImportValidationError) as missing_info:
        run_import(db_session, missing)
    assert "file is missing" in str(missing_info.value)


def test_reset_requires_confirmation_and_restores_demo_state(api, data_dir, monkeypatch):
    api.patch(
        "/api/v1/mail-threads/MT_HARTMANN_PRICE/reply",
        json={"text": "Edited before reset"},
    )
    api.patch("/api/v1/tasks/TK002/status", json={"status": "done"})
    api.post("/api/v1/tasks", json={"email_id": "E024"})

    from app.db import SessionLocal
    from app.import_data import table_counts as counts_for

    with SessionLocal() as session:
        assert session.get(models.Task, "TK002").status == "done"
        assert session.get(models.Task, "TK101") is not None

    # Confirmation is required; a cancelled reset changes nothing.
    monkeypatch.setattr(builtins, "input", lambda _prompt="": "no")
    assert cli_main(["reset"]) == 1
    with SessionLocal() as session:
        assert session.get(models.Task, "TK002").status == "done"
        assert session.get(models.Task, "TK101") is not None

    assert cli_main(["reset", "--yes"]) == 0
    with SessionLocal() as session:
        session.expire_all()
        assert session.get(models.Task, "TK002").status == "not_started"
        assert session.get(models.Task, "TK101") is None
        assert session.get(models.Task, "TK009").status == "done"
        state = session.get(models.ReplyState, "MT_HARTMANN_PRICE")
        thread = session.get(models.MailThread, "MT_HARTMANN_PRICE")
        assert state.status == "draft"
        assert state.text == thread.data["suggestedReply"]
        counts = counts_for(session)
        assert counts["tasks"] == 16
        assert counts["audit_logs"] == 0
        assert counts["sessions"] == 0
        assert counts["users"] == 1
