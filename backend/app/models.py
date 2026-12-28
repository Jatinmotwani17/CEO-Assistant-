from datetime import datetime as PyDateTime

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


class Company(Base):
    __tablename__ = "companies"
    company_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class Contact(Base):
    __tablename__ = "contacts"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class Client(Base):
    __tablename__ = "clients"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class Email(Base):
    __tablename__ = "emails"
    email_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    thread_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    mailbox: Mapped[str | None] = mapped_column(String(32), nullable=True)
    datetime: Mapped[PyDateTime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class MailThread(Base):
    __tablename__ = "mail_threads"
    id: Mapped[str] = mapped_column(String(128), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    thread_id: Mapped[str] = mapped_column(String(128), nullable=False, unique=True, index=True)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class ReplyState(Base):
    __tablename__ = "reply_states"
    mail_thread_id: Mapped[str] = mapped_column(
        ForeignKey("mail_threads.id", ondelete="CASCADE"), primary_key=True
    )
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="draft")
    text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    updated_at: Mapped[PyDateTime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class Meeting(Base):
    __tablename__ = "meetings"
    meeting_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    start: Mapped[PyDateTime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class MeetingSegment(Base):
    __tablename__ = "meeting_segments"
    seg_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    meeting_id: Mapped[str] = mapped_column(ForeignKey("meetings.meeting_id", ondelete="CASCADE"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    speaker: Mapped[str | None] = mapped_column(String(160), nullable=True)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class Chat(Base):
    __tablename__ = "chats"
    chat_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    source_id: Mapped[str] = mapped_column(String(160), nullable=False, unique=True, index=True)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class ChatMessage(Base):
    __tablename__ = "chat_messages"
    message_id: Mapped[str] = mapped_column(String(160), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    chat_id: Mapped[str] = mapped_column(ForeignKey("chats.chat_id", ondelete="CASCADE"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    datetime: Mapped[PyDateTime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class SmsMessage(Base):
    __tablename__ = "sms_messages"
    sms_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    datetime: Mapped[PyDateTime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class Call(Base):
    __tablename__ = "calls"
    call_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    datetime: Mapped[PyDateTime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class CalendarEvent(Base):
    __tablename__ = "calendar_events"
    event_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    start: Mapped[PyDateTime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class Briefing(Base):
    __tablename__ = "briefings"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    event_id: Mapped[str | None] = mapped_column(
        ForeignKey("calendar_events.event_id"), nullable=True, index=True
    )
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class Task(Base):
    __tablename__ = "tasks"
    task_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="not_started", index=True)
    owner_key: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    priority: Mapped[str | None] = mapped_column(String(32), nullable=True)
    due_date: Mapped[str | None] = mapped_column(String(32), nullable=True)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class Deadline(Base):
    __tablename__ = "deadlines"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class Risk(Base):
    __tablename__ = "risks"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class Initiative(Base):
    __tablename__ = "initiatives"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class Competitor(Base):
    __tablename__ = "competitors"
    competitor_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class CompetitorUpdate(Base):
    __tablename__ = "competitor_updates"
    update_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    published_at: Mapped[str | None] = mapped_column(String(32), nullable=True)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class Sop(Base):
    __tablename__ = "sops"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    version: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    effective_date: Mapped[str] = mapped_column(String(32), nullable=False)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class PlantProduction(Base):
    __tablename__ = "plant_production"
    record_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class PlantDieLife(Base):
    __tablename__ = "plant_die_life"
    die_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    snapshot: Mapped[str | None] = mapped_column(String(64), nullable=True)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class PlantPmSchedule(Base):
    __tablename__ = "plant_pm_schedule"
    pm_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class PlantReceivables(Base):
    __tablename__ = "plant_receivables"
    record_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class PlantSteelPrices(Base):
    __tablename__ = "plant_steel_prices"
    record_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class PlantCustomerSchedule(Base):
    __tablename__ = "plant_customer_schedule"
    record_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    data: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)


class SourceRegistry(Base):
    __tablename__ = "source_registry"
    source_id: Mapped[str] = mapped_column(String(160), primary_key=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    access: Mapped[str] = mapped_column(String(16), nullable=False, default="business")


class RecordLink(Base):
    __tablename__ = "record_links"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    owner_type: Mapped[str] = mapped_column(String(64), nullable=False)
    owner_id: Mapped[str] = mapped_column(String(160), nullable=False)
    kind: Mapped[str] = mapped_column(String(32), nullable=False)
    target_id: Mapped[str] = mapped_column(ForeignKey("source_registry.source_id"), nullable=False, index=True)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    __table_args__ = (
        UniqueConstraint("owner_type", "owner_id", "kind", "target_id", "position", name="uq_record_links_owner_kind_pos"),
        Index("ix_record_links_owner", "owner_type", "owner_id"),
    )


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(512), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[PyDateTime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class Session(Base):
    __tablename__ = "sessions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    csrf_token: Mapped[str] = mapped_column(String(128), nullable=False)
    expires_at: Mapped[PyDateTime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    created_at: Mapped[PyDateTime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    company_id: Mapped[str] = mapped_column(ForeignKey("companies.company_id"), nullable=False, index=True)
    actor_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    action: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    old_value: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    new_value: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[PyDateTime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())

