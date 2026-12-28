"""Idempotent curated-data importer for the Aravali CEO Assistant.

Only reads the 24 curated JSON files under frontend/src/data. Never reads
ground_truth/, never overwrites an existing row (so saved user changes survive
re-import), and validates every reference before writing anything.
"""

from __future__ import annotations

import copy
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from sqlalchemy import func, select, text
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from . import models
from .config import get_settings

LINK_KEYS = ("relatedIds", "sourceIds", "evidenceIds")
ALLOWED_ACCESS = {"business", "ceo-only"}
TASK_STATUSES = {"not_started", "in_progress", "blocked", "done"}
SOP_STATUSES = {"approved", "draft", "outdated"}
MEETING_EVENT = {
    "M1": "C001",
    "M2": "C002",
    "M3": "C004",
    "M5": "C016",
    "M6": "C019",
    "M7": "C025",
}


class ImportValidationError(Exception):
    def __init__(self, errors: list[str]):
        self.errors = errors
        super().__init__("; ".join(errors[:5]))


@dataclass(frozen=True)
class EntitySpec:
    file: str
    entity_type: str
    model: type
    id_attr: str


SPECS = [
    EntitySpec("company.json", "company", models.Company, "company_id"),
    EntitySpec("contacts.json", "contact", models.Contact, "key"),
    EntitySpec("clients.json", "client", models.Client, "id"),
    EntitySpec("emails.json", "email", models.Email, "email_id"),
    EntitySpec("mailThreads.json", "mail_thread", models.MailThread, "id"),
    EntitySpec("meetings.json", "meeting", models.Meeting, "meeting_id"),
    EntitySpec("chats.json", "chat", models.Chat, "chat_id"),
    EntitySpec("sms.json", "sms", models.SmsMessage, "sms_id"),
    EntitySpec("calls.json", "call", models.Call, "call_id"),
    EntitySpec("calendar.json", "calendar_event", models.CalendarEvent, "event_id"),
    EntitySpec("briefings.json", "briefing", models.Briefing, "id"),
    EntitySpec("tasks.json", "task", models.Task, "task_id"),
    EntitySpec("deadlines.json", "deadline", models.Deadline, "id"),
    EntitySpec("risks.json", "risk", models.Risk, "id"),
    EntitySpec("initiatives.json", "initiative", models.Initiative, "id"),
    EntitySpec("competitors.json", "competitor", models.Competitor, "competitor_id"),
    EntitySpec("competitorUpdates.json", "competitor_update", models.CompetitorUpdate, "update_id"),
    EntitySpec("sops.json", "sop", models.Sop, "id"),
    EntitySpec("plantDailyProduction.json", "plant_production", models.PlantProduction, "record_id"),
    EntitySpec("plantDieLife.json", "plant_die_life", models.PlantDieLife, "die_id"),
    EntitySpec("plantPmSchedule.json", "plant_pm_schedule", models.PlantPmSchedule, "pm_id"),
    EntitySpec("plantReceivables.json", "plant_receivables", models.PlantReceivables, "record_id"),
    EntitySpec("plantSteelPrices.json", "plant_steel_prices", models.PlantSteelPrices, "record_id"),
    EntitySpec("plantCustomerSchedule.json", "plant_customer_schedule", models.PlantCustomerSchedule, "record_id"),
]
SPEC_BY_FILE = {spec.file: spec for spec in SPECS}


def _parse_dt(value: Any) -> datetime | None:
    if not isinstance(value, str) or not value:
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed


def _canonical_id(file: str, record: dict[str, Any]) -> str | None:
    if file == "company.json":
        value = record.get("company_id")
        return value if isinstance(value, str) and value else None
    if file == "contacts.json":
        value = record.get("key")
        return value if isinstance(value, str) and value else None
    if file == "chats.json":
        value = record.get("sourceId")
        if isinstance(value, str) and value.startswith("WA:"):
            return value
        chat_id = record.get("chat_id")
        return f"WA:{chat_id}" if isinstance(chat_id, str) and chat_id else None
    for key in (
        "company_id",
        "email_id",
        "meeting_id",
        "event_id",
        "sms_id",
        "call_id",
        "task_id",
        "update_id",
        "competitor_id",
        "pm_id",
        "die_id",
        "record_id",
        "id",
    ):
        value = record.get(key)
        if isinstance(value, str) and value:
            return value
    return None


def _records_from_doc(doc: Any) -> list[dict[str, Any]]:
    if isinstance(doc, list):
        return [item for item in doc if isinstance(item, dict)]
    if isinstance(doc, dict):
        return [doc]
    return []


def _walk_strings(value: Any, path: str, on_string):
    if isinstance(value, str):
        on_string(value, path)
    elif isinstance(value, list):
        for index, item in enumerate(value):
            _walk_strings(item, f"{path}[{index}]", on_string)
    elif isinstance(value, dict):
        for key, child in value.items():
            _walk_strings(child, f"{path}.{key}" if path else key, on_string)


def _split_payload(record: dict[str, Any]) -> tuple[dict[str, Any], dict[str, list[str]], str]:
    payload = copy.deepcopy(record)
    access = payload.pop("access", None)
    links: dict[str, list[str]] = {}
    for key in LINK_KEYS:
        value = payload.get(key)
        if isinstance(value, list) and len(value) > 0:
            links[key] = list(value)
            payload.pop(key)
    return payload, links, access


def load_and_validate(data_dir: Path | str | None = None):
    directory = Path(data_dir) if data_dir else get_settings().resolved_data_dir
    errors: list[str] = []
    docs: dict[str, Any] = {}
    entries: list[dict[str, Any]] = []
    known_ids: dict[str, str] = {}
    contact_names: dict[str, str] = {}

    for spec in SPECS:
        path = directory / spec.file
        if not path.exists():
            errors.append(f"{spec.file}: file is missing")
            continue
        try:
            doc = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            errors.append(f"{spec.file}: invalid JSON ({exc.__class__.__name__})")
            continue
        records = _records_from_doc(doc)
        if len(records) == 0:
            errors.append(f"{spec.file}: expected one object or an array of records")
            continue
        docs[spec.file] = doc
        if spec.file == "contacts.json":
            for record in records:
                key = record.get("key")
                if isinstance(key, str):
                    contact_names[key] = record.get("name")
        for index, record in enumerate(records):
            cid = _canonical_id(spec.file, record)
            if not cid:
                errors.append(f"{spec.file}[{index}]: missing recognisable source ID")
                continue
            if cid in known_ids:
                errors.append(f"{spec.file}[{cid}]: duplicate record ID (already in {known_ids[cid]})")
                continue
            known_ids[cid] = spec.file
            entries.append({"spec": spec, "record": record, "id": cid, "index": index})

    email_thread_ids: set[str] = set()
    task_ids: set[str] = set()
    event_ids: set[str] = set()
    thread_ids: set[str] = set()
    for entry in entries:
        record = entry["record"]
        file = entry["spec"].file
        if file == "emails.json" and isinstance(record.get("thread_id"), str):
            email_thread_ids.add(record["thread_id"])
        if file == "tasks.json" and isinstance(record.get("task_id"), str):
            task_ids.add(record["task_id"])
        if file == "calendar.json" and isinstance(record.get("event_id"), str):
            event_ids.add(record["event_id"])
        if file == "mailThreads.json" and isinstance(record.get("threadId"), str):
            thread_ids.add(record["threadId"])

    for entry in entries:
        spec = entry["spec"]
        record = entry["record"]
        rid = entry["id"]
        where = f"{spec.file}[{rid}]"

        if record.get("access") not in ALLOWED_ACCESS:
            errors.append(f"{where}.access: expected 'business' or 'ceo-only'")

        def validate_refs(value: Any, path: str):
            if isinstance(value, list):
                for idx, item in enumerate(value):
                    validate_refs(item, f"{path}[{idx}]")
                return
            if not isinstance(value, dict):
                return
            for key, child in value.items():
                next_path = f"{path}.{key}" if path else key
                if key in LINK_KEYS:
                    if not isinstance(child, list):
                        errors.append(f"{where}.{next_path}: {key} must be an array")
                    else:
                        for ref_idx, ref in enumerate(child):
                            if not isinstance(ref, str) or not ref:
                                errors.append(f"{where}.{next_path}[{ref_idx}]: empty or invalid reference")
                            elif ref not in known_ids:
                                errors.append(f"{where}.{next_path}[{ref_idx}]: unknown ID '{ref}'")
                    continue
                if key in {"sourceId", "proofSourceId", "completionSourceId"}:
                    if not isinstance(child, str) or not child:
                        errors.append(f"{where}.{next_path}: must be a non-empty source ID")
                    elif child not in known_ids:
                        errors.append(f"{where}.{next_path}: unknown ID '{child}'")
                    continue
                if key in {"ownerId", "ownerKey"} and child is not None:
                    if child not in contact_names:
                        errors.append(f"{where}.{next_path}: unknown contact '{child}'")
                    continue
                if key == "competitor_id" and child is not None:
                    if child not in known_ids:
                        errors.append(f"{where}.{next_path}: unknown ID '{child}'")
                    continue
                if key == "eventId" and child is not None:
                    if child not in event_ids:
                        errors.append(f"{where}.{next_path}: unknown event '{child}'")
                    continue
                if key == "taskId" and child is not None:
                    if child not in task_ids:
                        errors.append(f"{where}.{next_path}: unknown task '{child}'")
                    continue
                if key == "calendarEventId" and child is not None:
                    if child not in event_ids:
                        errors.append(f"{where}.{next_path}: unknown event '{child}'")
                    continue
                if key == "threadId" and child is not None:
                    if spec.file in {"emails.json", "mailThreads.json", "deadlines.json"} and child not in email_thread_ids:
                        errors.append(f"{where}.{next_path}: unknown email thread '{child}'")
                    elif child not in email_thread_ids and child not in thread_ids:
                        errors.append(f"{where}.{next_path}: unknown thread '{child}'")
                    continue
                if key in {"relatedIds", "sourceIds", "evidenceIds"}:
                    continue
                validate_refs(child, next_path)

        validate_refs(record, "")

        file = spec.file
        if file == "tasks.json":
            if record.get("status") not in TASK_STATUSES:
                errors.append(f"{where}.status: invalid task status")
            if not isinstance(record.get("sourceIds"), list) or not record.get("sourceIds"):
                errors.append(f"{where}.sourceIds: task must cite at least one source")
            owner_key = record.get("ownerKey")
            if not isinstance(owner_key, str) or owner_key not in contact_names:
                errors.append(f"{where}.ownerKey: unknown contact '{owner_key}'")
            elif contact_names.get(owner_key) != record.get("owner"):
                errors.append(f"{where}.owner: does not match contact '{owner_key}'")
            if record.get("status") == "done":
                if not record.get("proofSourceId") or not _parse_dt(record.get("completedAt")):
                    errors.append(f"{where}: Done task requires proofSourceId and completedAt")
            if record.get("dependsOn"):
                for dep in record.get("dependsOn", []):
                    if dep not in task_ids:
                        errors.append(f"{where}.dependsOn: unknown task '{dep}'")
        if file == "mailThreads.json":
            if record.get("threadId") not in email_thread_ids:
                errors.append(f"{where}.threadId: no emails for thread '{record.get('threadId')}'")
        if file == "emails.json":
            if record.get("thread_id") not in thread_ids:
                errors.append(f"{where}.thread_id: no mailThreads record for thread '{record.get('thread_id')}'")
        if file == "deadlines.json":
            if record.get("taskId") not in task_ids:
                errors.append(f"{where}.taskId: unknown task '{record.get('taskId')}'")
            if record.get("threadId") is not None and record.get("threadId") not in thread_ids:
                errors.append(f"{where}.threadId: unknown thread '{record.get('threadId')}'")
        if file == "briefings.json" and record.get("eventId") is not None:
            if record.get("eventId") not in event_ids:
                errors.append(f"{where}.eventId: unknown calendar event '{record.get('eventId')}'")
        if file == "sops.json":
            if record.get("status") not in SOP_STATUSES:
                errors.append(f"{where}.status: invalid SOP status")
            for key in ("version", "effectiveDate"):
                if not record.get(key):
                    errors.append(f"{where}.{key}: required")
        if file == "calendar.json":
            for ref in record.get("relatedIds", []) or []:
                if isinstance(ref, str) and ref.startswith("M") and ref[1:].isdigit():
                    if MEETING_EVENT.get(ref) != record.get("event_id"):
                        errors.append(f"{where}.relatedIds: meeting {ref} belongs to {MEETING_EVENT.get(ref) or 'no mapped event'}")
        if file == "meetings.json" and rid in MEETING_EVENT:
            mapped_event = MEETING_EVENT[rid]
            if mapped_event not in (record.get("relatedIds") or []):
                errors.append(f"{where}.relatedIds: must link mapped event {mapped_event}")

    for thread_id in sorted(email_thread_ids):
        if thread_id not in thread_ids:
            errors.append(f"mailThreads.json: missing curated thread for email thread '{thread_id}'")
    for thread_id in sorted(thread_ids):
        if thread_id not in email_thread_ids:
            errors.append(f"mailThreads.json: thread '{thread_id}' has no emails")

    if errors:
        raise ImportValidationError(errors)
    return docs, entries, known_ids


def _build_row(spec: EntitySpec, entry: dict[str, Any], company_id: str):
    record = entry["record"]
    rid = entry["id"]
    payload, links, access = _split_payload(record)
    if spec.model is models.Meeting:
        payload.pop("segments", None)
    elif spec.model is models.Chat:
        payload.pop("messages", None)
    row: dict[str, Any] = {
        "company_id": company_id,
        "access": access,
        "sort_order": entry["index"],
        "data": payload,
    }
    if spec.model is models.Company:
        row = {"company_id": rid, "access": access, "data": payload}
        row["data"] = payload
    else:
        row[spec.id_attr] = rid

    if spec.model is models.Email:
        row.update(
            thread_id=record.get("thread_id"),
            mailbox=record.get("mailbox"),
            datetime=_parse_dt(record.get("datetime")),
        )
    elif spec.model is models.MailThread:
        row.update(thread_id=record.get("threadId"))
    elif spec.model is models.Meeting:
        row.update(start=_parse_dt(record.get("start")))
    elif spec.model is models.Chat:
        row.update(source_id=record.get("sourceId") or f"WA:{record.get('chat_id')}")
    elif spec.model in (models.SmsMessage, models.Call):
        row.update(datetime=_parse_dt(record.get("datetime")))
    elif spec.model is models.CalendarEvent:
        row.update(start=_parse_dt(record.get("start")))
    elif spec.model is models.Briefing:
        row.update(event_id=record.get("eventId"))
    elif spec.model is models.Task:
        row.update(
            status=record.get("status"),
            owner_key=record.get("ownerKey"),
            priority=record.get("priority"),
            due_date=record.get("dueDate"),
        )
    elif spec.model is models.CompetitorUpdate:
        row.update(published_at=record.get("publishedAt"))
    elif spec.model is models.Sop:
        row.update(
            version=str(record.get("version")),
            status=record.get("status"),
            effective_date=str(record.get("effectiveDate")),
        )
    elif spec.model is models.PlantDieLife:
        row.update(snapshot=record.get("snapshot"))
    return row, links


def _insert_ignore(session: Session, model, rows: list[dict[str, Any]]) -> None:
    if not rows:
        return
    session.execute(pg_insert(model).values(rows).on_conflict_do_nothing())


def run_import(session: Session, data_dir: Path | str | None = None) -> dict[str, int]:
    docs, entries, known_ids = load_and_validate(data_dir)
    company_entries = [e for e in entries if e["spec"].model is models.Company]
    if len(company_entries) != 1:
        raise ImportValidationError(["company.json: expected exactly one company record"])
    company_id = company_entries[0]["id"]

    rows_by_model: dict[type, list[dict[str, Any]]] = {}
    link_rows: list[dict[str, Any]] = []
    registry_rows: list[dict[str, Any]] = []
    segment_rows: list[dict[str, Any]] = []
    message_rows: list[dict[str, Any]] = []
    reply_rows: list[dict[str, Any]] = []

    for entry in entries:
        spec = entry["spec"]
        record = entry["record"]
        rid = entry["id"]
        row, links = _build_row(spec, entry, company_id)
        rows_by_model.setdefault(spec.model, []).append(row)
        registry_rows.append(
            {
                "source_id": rid,
                "company_id": company_id,
                "entity_type": spec.entity_type,
                "access": record.get("access"),
            }
        )
        for kind, targets in links.items():
            for position, target in enumerate(targets):
                link_rows.append(
                    {
                        "company_id": company_id,
                        "owner_type": spec.entity_type,
                        "owner_id": rid,
                        "kind": kind,
                        "target_id": target,
                        "position": position,
                    }
                )
        if spec.model is models.Meeting:
            for seg_index, segment in enumerate(record.get("segments") or []):
                seg_id = segment.get("seg_id")
                if not seg_id:
                    raise ImportValidationError([f"meetings.json[{rid}].segments[{seg_index}]: missing seg_id"])
                segment_rows.append(
                    {
                        "seg_id": seg_id,
                        "company_id": company_id,
                        "meeting_id": rid,
                        "access": record.get("access"),
                        "sort_order": seg_index,
                        "speaker": segment.get("speaker"),
                        "data": copy.deepcopy(segment),
                    }
                )
        if spec.model is models.Chat:
            for msg_index, message in enumerate(record.get("messages") or []):
                msg_id = message.get("message_id")
                if not msg_id:
                    raise ImportValidationError([f"chats.json[{rid}].messages[{msg_index}]: missing message_id"])
                message_rows.append(
                    {
                        "message_id": msg_id,
                        "company_id": company_id,
                        "chat_id": rid,
                        "access": record.get("access"),
                        "sort_order": msg_index,
                        "datetime": _parse_dt(message.get("datetime")),
                        "data": copy.deepcopy(message),
                    }
                )
        if spec.model is models.MailThread:
            reply_rows.append(
                {
                    "mail_thread_id": rid,
                    "company_id": company_id,
                    "status": "draft",
                    "text": record.get("suggestedReply") or "",
                }
            )

    try:
        _insert_ignore(session, models.Company, rows_by_model.get(models.Company, []))
        for spec in SPECS:
            if spec.model is models.Company:
                continue
            _insert_ignore(session, spec.model, rows_by_model.get(spec.model, []))
        _insert_ignore(session, models.MeetingSegment, segment_rows)
        _insert_ignore(session, models.ChatMessage, message_rows)
        _insert_ignore(session, models.SourceRegistry, registry_rows)
        _insert_ignore(session, models.RecordLink, link_rows)
        _insert_ignore(session, models.ReplyState, reply_rows)
        session.commit()
    except Exception:
        session.rollback()
        raise

    return {
        "files": len(docs),
        "records": len(entries),
        "links": len(link_rows),
        "segments": len(segment_rows),
        "messages": len(message_rows),
    }


RESET_EXCLUDED_TABLES = {"companies", "users"}


def reset_demo(session: Session, data_dir: Path | str | None = None) -> dict[str, int]:
    table_names = [
        table.name
        for table in models.Base.metadata.sorted_tables
        if table.name not in RESET_EXCLUDED_TABLES
    ]
    session.execute(text(f"TRUNCATE TABLE {', '.join(table_names)} RESTART IDENTITY CASCADE"))
    session.commit()
    return run_import(session, data_dir)


def table_counts(session: Session) -> dict[str, int]:
    counts: dict[str, int] = {}
    for table in models.Base.metadata.sorted_tables:
        model = next(cls for cls in models.Base.registry.mappers if cls.class_.__tablename__ == table.name).class_
        counts[table.name] = int(session.scalar(select(func.count()).select_from(model)) or 0)
    return counts
