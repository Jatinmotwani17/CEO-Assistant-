from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: Any | None = None


class ErrorResponse(BaseModel):
    error: ErrorDetail


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    name: str
    title: str


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=512)


class AuthResponse(BaseModel):
    user: UserOut
    csrf_token: str
    demo_today: str


class SessionResponse(AuthResponse):
    authenticated: bool = True


class OkResponse(BaseModel):
    ok: bool = True


class ReplyUpdateRequest(BaseModel):
    text: str = Field(max_length=20000)


class ThreadResponse(BaseModel):
    thread: dict[str, Any]


class TaskCreateRequest(BaseModel):
    email_id: str = Field(min_length=1, max_length=64)
    thread_id: str | None = Field(default=None, max_length=64)
    title: str | None = Field(default=None, max_length=500)
    owner_key: str | None = Field(default=None, max_length=64)
    due_date: str | None = Field(default=None, max_length=32)
    priority: Literal["critical", "high", "medium", "low"] | None = None


class TaskStatusUpdateRequest(BaseModel):
    status: Literal["not_started", "in_progress", "blocked", "done"]


class TaskResponse(BaseModel):
    task: dict[str, Any]


class PlantDataResponse(BaseModel):
    production: list[dict[str, Any]]
    dieLife: list[dict[str, Any]]
    pmSchedule: list[dict[str, Any]]
    receivables: list[dict[str, Any]]
    steelPrices: list[dict[str, Any]]
    customerSchedule: list[dict[str, Any]]


class BootstrapResponse(BaseModel):
    user: UserOut
    csrf_token: str
    meta: dict[str, Any]
    company: dict[str, Any] | None
    contacts: list[dict[str, Any]]
    clients: list[dict[str, Any]]
    emails: list[dict[str, Any]]
    threads: list[dict[str, Any]]
    mailThreads: list[dict[str, Any]]
    meetings: list[dict[str, Any]]
    chats: list[dict[str, Any]]
    sms: list[dict[str, Any]]
    calls: list[dict[str, Any]]
    calendarEvents: list[dict[str, Any]]
    tasks: list[dict[str, Any]]
    deadlines: list[dict[str, Any]]
    risks: list[dict[str, Any]]
    briefings: list[dict[str, Any]]
    sops: list[dict[str, Any]]
    competitors: list[dict[str, Any]]
    competitorUpdates: list[dict[str, Any]]
    initiatives: list[dict[str, Any]]
    plant: PlantDataResponse


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    company_id: str
    actor_user_id: int | None
    action: str
    entity_type: str
    entity_id: str
    old_value: dict[str, Any] | None
    new_value: dict[str, Any] | None
    created_at: datetime
