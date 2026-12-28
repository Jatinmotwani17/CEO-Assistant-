"""Read-side serializers that rebuild the frontend's exact record shapes."""

from __future__ import annotations

import copy
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models

PRIORITY_RANK = {"critical": 0, "high": 1, "medium": 2, "low": 3}
MAIL_THREAD_ID = "T-HARTMANN-PRICE"
STEEL_THREAD_ID = "T-STEEL"
MPCB_THREAD_ID = "T-MPCB"

ENTITY_MODELS: dict[str, tuple[type, str]] = {
    "company": (models.Company, "company_id"),
    "contact": (models.Contact, "key"),
    "client": (models.Client, "id"),
    "email": (models.Email, "email_id"),
    "mail_thread": (models.MailThread, "id"),
    "meeting": (models.Meeting, "meeting_id"),
    "chat": (models.Chat, "source_id"),
    "sms": (models.SmsMessage, "sms_id"),
    "call": (models.Call, "call_id"),
    "calendar_event": (models.CalendarEvent, "event_id"),
    "briefing": (models.Briefing, "id"),
    "task": (models.Task, "task_id"),
    "deadline": (models.Deadline, "id"),
    "risk": (models.Risk, "id"),
    "initiative": (models.Initiative, "id"),
    "competitor": (models.Competitor, "competitor_id"),
    "competitor_update": (models.CompetitorUpdate, "update_id"),
    "sop": (models.Sop, "id"),
    "plant_production": (models.PlantProduction, "record_id"),
    "plant_die_life": (models.PlantDieLife, "die_id"),
    "plant_pm_schedule": (models.PlantPmSchedule, "pm_id"),
    "plant_receivables": (models.PlantReceivables, "record_id"),
    "plant_steel_prices": (models.PlantSteelPrices, "record_id"),
    "plant_customer_schedule": (models.PlantCustomerSchedule, "record_id"),
}


def js_timestamp(value: Any) -> float:
    """Parse date/datetime like JavaScript Date.parse; null/invalid -> 0."""
    if not isinstance(value, str) or not value:
        return 0.0
    raw = value.strip()
    try:
        if len(raw) == 10 and raw[4] == "-" and raw[7] == "-":
            parsed = datetime.fromisoformat(raw + "T00:00:00+00:00")
        else:
            parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return 0.0
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.timestamp()


class WorkspaceReader:
    """Reads one consistent snapshot of workspace collections."""

    def __init__(self, session: Session):
        self.session = session
        self.links: dict[tuple[str, str], dict[str, list[str]]] = {}
        for link in session.scalars(
            select(models.RecordLink).order_by(
                models.RecordLink.owner_type,
                models.RecordLink.owner_id,
                models.RecordLink.position,
                models.RecordLink.id,
            )
        ):
            self.links.setdefault((link.owner_type, link.owner_id), {}).setdefault(
                link.kind, []
            ).append(link.target_id)

        self.reply_states = {
            row.mail_thread_id: row
            for row in session.scalars(select(models.ReplyState))
        }
        self.task_statuses = dict(
            session.execute(select(models.Task.task_id, models.Task.status)).all()
        )
        self.segments_by_meeting: dict[str, list[Any]] = {}
        for seg in session.scalars(
            select(models.MeetingSegment).order_by(
                models.MeetingSegment.meeting_id, models.MeetingSegment.sort_order
            )
        ):
            self.segments_by_meeting.setdefault(seg.meeting_id, []).append(seg)
        self.messages_by_chat: dict[str, list[Any]] = {}
        for msg in session.scalars(
            select(models.ChatMessage).order_by(
                models.ChatMessage.chat_id, models.ChatMessage.sort_order
            )
        ):
            self.messages_by_chat.setdefault(msg.chat_id, []).append(msg)

    @staticmethod
    def _owner_id(entity_type: str, row: Any) -> str:
        attr = ENTITY_MODELS[entity_type][1]
        return str(getattr(row, attr))

    def _serialize(self, row: Any, entity_type: str) -> dict[str, Any]:
        owner_id = self._owner_id(entity_type, row)
        record = copy.deepcopy(row.data)
        record["access"] = row.access
        for kind, targets in self.links.get((entity_type, owner_id), {}).items():
            record[kind] = list(targets)

        if entity_type == "company":
            record["company_id"] = row.company_id
        elif entity_type == "meeting":
            record["segments"] = [
                copy.deepcopy(seg.data)
                for seg in self.segments_by_meeting.get(row.meeting_id, [])
            ]
        elif entity_type == "chat":
            messages = [
                copy.deepcopy(msg.data)
                for msg in self.messages_by_chat.get(row.chat_id, [])
            ]
            record["sourceId"] = row.source_id
            record["messages"] = messages
            record["messageCount"] = len(messages)
            record["latestAt"] = messages[-1].get("datetime") if messages else None
        elif entity_type == "mail_thread":
            state = self.reply_states.get(row.id)
            if state is None:
                reply_state = {
                    "status": "draft",
                    "text": record.get("suggestedReply") or "",
                }
            else:
                reply_state = {"status": state.status, "text": state.text}
            record["replyState"] = reply_state
            cleared_by = None
            if row.thread_id == MAIL_THREAD_ID and reply_state["status"] == "approved-demo":
                cleared_by = "reply"
            elif self.task_statuses.get("TK002") == "done" and row.thread_id == MPCB_THREAD_ID:
                cleared_by = "task"
            elif self.task_statuses.get("TK005") == "done" and row.thread_id == STEEL_THREAD_ID:
                cleared_by = "task"
            record["decisionCleared"] = bool(cleared_by)
            record["decisionClearedBy"] = cleared_by
        return record

    def _list_serialized(self, entity_type: str, order_by=None) -> list[dict[str, Any]]:
        model, _ = ENTITY_MODELS[entity_type]
        query = select(model)
        if order_by is not None:
            query = query.order_by(order_by)
        return [self._serialize(row, entity_type) for row in self.session.scalars(query)]

    def company(self) -> dict[str, Any] | None:
        row = self.session.scalars(
            select(models.Company).order_by(models.Company.company_id)
        ).first()
        return self._serialize(row, "company") if row else None

    def contacts(self) -> list[dict[str, Any]]:
        return self._list_serialized("contact", models.Contact.sort_order)

    def contact_by_key(self, key: str) -> dict[str, Any] | None:
        row = self.session.get(models.Contact, key)
        return self._serialize(row, "contact") if row else None

    def clients(self) -> list[dict[str, Any]]:
        return self._list_serialized("client", models.Client.sort_order)

    def emails(self, filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        items = self._list_serialized("email")
        items.sort(key=lambda r: (-js_timestamp(r.get("datetime")), str(r.get("email_id"))))
        filters = filters or {}
        thread_id = filters.get("thread_id") or filters.get("threadId")
        if thread_id:
            items = [r for r in items if r.get("thread_id") == thread_id]
        if filters.get("label"):
            items = [r for r in items if filters["label"] in (r.get("labels") or [])]
        if filters.get("mailbox"):
            items = [r for r in items if r.get("mailbox") == filters["mailbox"]]
        search = (filters.get("search") or "").strip().lower()
        if search:
            def haystack(r: dict[str, Any]) -> str:
                parts = [
                    r.get("email_id"),
                    r.get("subject"),
                    r.get("body"),
                    (r.get("from") or {}).get("name"),
                    (r.get("from") or {}).get("email"),
                ]
                for person in (r.get("to") or []) + (r.get("cc") or []):
                    parts.extend([person.get("name"), person.get("email")])
                parts.extend(r.get("labels") or [])
                parts.extend(r.get("attachments") or [])
                return " ".join(str(p) for p in parts if p).lower()
            items = [r for r in items if search in haystack(r)]
        return items

    def email_by_id(self, email_id: str) -> dict[str, Any] | None:
        row = self.session.get(models.Email, email_id)
        return self._serialize(row, "email") if row else None

    def threads(self) -> list[dict[str, Any]]:
        emails = sorted(
            self.emails(),
            key=lambda r: (js_timestamp(r.get("datetime")), str(r.get("email_id"))),
        )
        by_thread: dict[str, dict[str, Any]] = {}
        for email in emails:
            thread_id = email.get("thread_id")
            if not thread_id:
                continue
            thread = by_thread.get(thread_id)
            if thread is None:
                subject = str(email.get("subject") or "")
                while subject.lower().startswith("re:"):
                    subject = subject[3:].lstrip()
                thread = {
                    "thread_id": thread_id,
                    "subject": subject,
                    "mailbox": email.get("mailbox"),
                    "emailIds": [],
                    "emailCount": 0,
                    "earliestAt": email.get("datetime"),
                    "latestAt": email.get("datetime"),
                    "latestEmailId": email.get("email_id"),
                    "participants": [],
                    "labels": [],
                }
                by_thread[thread_id] = thread
            thread["emailIds"].append(email.get("email_id"))
            thread["latestAt"] = email.get("datetime")
            thread["latestEmailId"] = email.get("email_id")
            names = []
            if (email.get("from") or {}).get("name"):
                names.append(email["from"]["name"])
            names.extend(
                person.get("name")
                for person in (email.get("to") or []) + (email.get("cc") or [])
                if person.get("name")
            )
            for name in names:
                if name not in thread["participants"]:
                    thread["participants"].append(name)
            for label in email.get("labels") or []:
                if label not in thread["labels"]:
                    thread["labels"].append(label)
        result = list(by_thread.values())
        for thread in result:
            thread["emailCount"] = len(thread["emailIds"])
        result.sort(key=lambda t: (-js_timestamp(t.get("latestAt")), str(t.get("thread_id"))))
        return result

    def thread_by_id(self, thread_id: str) -> dict[str, Any] | None:
        return next((t for t in self.threads() if t["thread_id"] == thread_id), None)

    def meetings(self) -> list[dict[str, Any]]:
        items = self._list_serialized("meeting")
        items.sort(key=lambda r: (js_timestamp(r.get("start")), str(r.get("meeting_id"))))
        return items

    def meeting_by_id(self, meeting_id: str) -> dict[str, Any] | None:
        row = self.session.get(models.Meeting, meeting_id)
        return self._serialize(row, "meeting") if row else None

    def chats(self) -> list[dict[str, Any]]:
        items = self._list_serialized("chat")
        items.sort(key=lambda r: (-js_timestamp(r.get("latestAt")), str(r.get("chat_id"))))
        return items

    def chat_by_id(self, chat_id_or_source: str) -> dict[str, Any] | None:
        normalized = str(chat_id_or_source).removeprefix("WA:")
        row = self.session.scalars(
            select(models.Chat).where(
                (models.Chat.chat_id == normalized)
                | (models.Chat.source_id == chat_id_or_source)
            )
        ).first()
        return self._serialize(row, "chat") if row else None

    def sms(self) -> list[dict[str, Any]]:
        items = self._list_serialized("sms")
        items.sort(key=lambda r: (-js_timestamp(r.get("datetime")), str(r.get("sms_id"))))
        return items

    def sms_by_id(self, sms_id: str) -> dict[str, Any] | None:
        row = self.session.get(models.SmsMessage, sms_id)
        return self._serialize(row, "sms") if row else None

    def calls(self) -> list[dict[str, Any]]:
        items = self._list_serialized("call")
        items.sort(key=lambda r: (-js_timestamp(r.get("datetime")), str(r.get("call_id"))))
        return items

    def call_by_id(self, call_id: str) -> dict[str, Any] | None:
        row = self.session.get(models.Call, call_id)
        return self._serialize(row, "call") if row else None

    def calendar_events(self) -> list[dict[str, Any]]:
        items = self._list_serialized("calendar_event")
        items.sort(key=lambda r: (js_timestamp(r.get("start")), str(r.get("event_id"))))
        return items

    def calendar_event_by_id(self, event_id: str) -> dict[str, Any] | None:
        row = self.session.get(models.CalendarEvent, event_id)
        return self._serialize(row, "calendar_event") if row else None

    def tasks(self, filters: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        items = self._list_serialized("task")
        filters = filters or {}
        if filters.get("status"):
            items = [t for t in items if t.get("status") == filters["status"]]
        owner_key = filters.get("owner_key") or filters.get("ownerKey")
        if owner_key:
            items = [t for t in items if t.get("ownerKey") == owner_key]
        items.sort(
            key=lambda r: (
                1 if r.get("status") == "done" else 0,
                js_timestamp(r.get("dueDate")),
                str(r.get("task_id")),
            )
        )
        return items

    def task_by_id(self, task_id: str) -> dict[str, Any] | None:
        row = self.session.get(models.Task, task_id)
        return self._serialize(row, "task") if row else None

    def mail_threads(self) -> list[dict[str, Any]]:
        items = self._list_serialized("mail_thread")
        items.sort(
            key=lambda r: (
                PRIORITY_RANK.get(r.get("priority"), 9),
                str(r.get("dueDate") or ""),
                str(r.get("id")),
            )
        )
        return items

    def mail_thread_by_ref(self, ref: str) -> dict[str, Any] | None:
        row = self.session.scalars(
            select(models.MailThread).where(
                (models.MailThread.id == ref)
                | (models.MailThread.thread_id == ref)
            )
        ).first()
        return self._serialize(row, "mail_thread") if row else None

    def deadlines(self) -> list[dict[str, Any]]:
        return self._list_serialized("deadline", models.Deadline.sort_order)

    def deadline_by_id(self, deadline_id: str) -> dict[str, Any] | None:
        row = self.session.get(models.Deadline, deadline_id)
        return self._serialize(row, "deadline") if row else None

    def risks(self) -> list[dict[str, Any]]:
        return self._list_serialized("risk", models.Risk.sort_order)

    def risk_by_id(self, risk_id: str) -> dict[str, Any] | None:
        row = self.session.get(models.Risk, risk_id)
        return self._serialize(row, "risk") if row else None

    def briefings(self) -> list[dict[str, Any]]:
        return self._list_serialized("briefing", models.Briefing.sort_order)

    def briefing_by_id(self, briefing_id: str) -> dict[str, Any] | None:
        row = self.session.get(models.Briefing, briefing_id)
        return self._serialize(row, "briefing") if row else None

    def briefing_by_event(self, event_id: str) -> dict[str, Any] | None:
        row = self.session.scalars(
            select(models.Briefing).where(models.Briefing.event_id == event_id)
            .order_by(models.Briefing.sort_order)
        ).first()
        return self._serialize(row, "briefing") if row else None

    def sops(self) -> list[dict[str, Any]]:
        items = self._list_serialized("sop")
        items.sort(key=lambda r: str(r.get("id")))
        return items

    def sop_by_id(self, sop_id: str) -> dict[str, Any] | None:
        row = self.session.get(models.Sop, sop_id)
        return self._serialize(row, "sop") if row else None

    def competitors(self) -> list[dict[str, Any]]:
        items = self._list_serialized("competitor")
        items.sort(key=lambda r: str(r.get("competitor_id")))
        return items

    def competitor_by_id(self, competitor_id: str) -> dict[str, Any] | None:
        row = self.session.get(models.Competitor, competitor_id)
        return self._serialize(row, "competitor") if row else None

    def competitor_updates(self) -> list[dict[str, Any]]:
        items = self._list_serialized("competitor_update")
        items.sort(key=lambda r: (-js_timestamp(r.get("publishedAt")), str(r.get("update_id"))))
        return items

    def competitor_update_by_id(self, update_id: str) -> dict[str, Any] | None:
        row = self.session.get(models.CompetitorUpdate, update_id)
        return self._serialize(row, "competitor_update") if row else None

    def initiatives(self) -> list[dict[str, Any]]:
        return self._list_serialized("initiative", models.Initiative.sort_order)

    def plant_production(self) -> list[dict[str, Any]]:
        return self._list_serialized("plant_production", models.PlantProduction.sort_order)

    def plant_die_life(self) -> list[dict[str, Any]]:
        return self._list_serialized("plant_die_life", models.PlantDieLife.sort_order)

    def plant_pm_schedule(self) -> list[dict[str, Any]]:
        return self._list_serialized("plant_pm_schedule", models.PlantPmSchedule.sort_order)

    def plant_receivables(self) -> list[dict[str, Any]]:
        return self._list_serialized("plant_receivables", models.PlantReceivables.sort_order)

    def plant_steel_prices(self) -> list[dict[str, Any]]:
        return self._list_serialized("plant_steel_prices", models.PlantSteelPrices.sort_order)

    def plant_customer_schedule(self) -> list[dict[str, Any]]:
        return self._list_serialized("plant_customer_schedule", models.PlantCustomerSchedule.sort_order)

    def plant_data(self) -> dict[str, list[dict[str, Any]]]:
        return {
            "production": self.plant_production(),
            "dieLife": self.plant_die_life(),
            "pmSchedule": self.plant_pm_schedule(),
            "receivables": self.plant_receivables(),
            "steelPrices": self.plant_steel_prices(),
            "customerSchedule": self.plant_customer_schedule(),
        }

    def source_by_id(self, source_id: str) -> dict[str, Any] | None:
        registry = self.session.get(models.SourceRegistry, source_id)
        if not registry:
            return None
        mapping = ENTITY_MODELS.get(registry.entity_type)
        if not mapping:
            return None
        model, attr = mapping
        row = self.session.scalars(
            select(model).where(getattr(model, attr) == source_id)
        ).first()
        if row is None:
            return None
        return self._serialize(row, registry.entity_type)

    def bootstrap_data(self) -> dict[str, Any]:
        return {
            "company": self.company(),
            "contacts": self.contacts(),
            "clients": self.clients(),
            "emails": self.emails(),
            "threads": self.threads(),
            "mailThreads": self.mail_threads(),
            "meetings": self.meetings(),
            "chats": self.chats(),
            "sms": self.sms(),
            "calls": self.calls(),
            "calendarEvents": self.calendar_events(),
            "tasks": self.tasks(),
            "deadlines": self.deadlines(),
            "risks": self.risks(),
            "briefings": self.briefings(),
            "sops": self.sops(),
            "competitors": self.competitors(),
            "competitorUpdates": self.competitor_updates(),
            "initiatives": self.initiatives(),
            "plant": self.plant_data(),
        }
