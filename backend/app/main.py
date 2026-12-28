from __future__ import annotations

import logging
import re
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, FastAPI, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import models, schemas
from .config import get_settings
from .db import get_db
from .security import hash_token, new_token, tokens_equal, verify_password
from .serializers import WorkspaceReader

logger = logging.getLogger("aravali")
settings = get_settings()


class APIError(Exception):
    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        details: Any | None = None,
    ):
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details
        super().__init__(message)


@dataclass
class AuthContext:
    db: Session
    session: models.Session
    user: models.User


def _error_response(status_code: int, code: str, message: str, details: Any = None) -> JSONResponse:
    payload = {"error": {"code": code, "message": message, "details": details}}
    return JSONResponse(status_code=status_code, content=payload)


def require_auth(request: Request, db: Session = Depends(get_db)) -> AuthContext:
    raw_token = request.cookies.get(settings.session_cookie_name)
    if not raw_token:
        raise APIError(401, "not_authenticated", "Login required.")
    session = db.scalar(
        select(models.Session).where(models.Session.token_hash == hash_token(raw_token))
    )
    if session is None:
        raise APIError(401, "not_authenticated", "Login required.")
    expires = session.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires <= datetime.now(timezone.utc):
        db.delete(session)
        db.commit()
        raise APIError(401, "session_expired", "Session expired. Sign in again.")
    user = db.get(models.User, session.user_id)
    if user is None or not user.is_active:
        raise APIError(401, "not_authenticated", "Login required.")
    return AuthContext(db=db, session=session, user=user)


def require_csrf(request: Request, auth: AuthContext = Depends(require_auth)) -> AuthContext:
    if request.method.upper() in {"POST", "PUT", "PATCH", "DELETE"}:
        supplied = request.headers.get(settings.csrf_header_name) or request.headers.get(
            "x-csrf-token"
        )
        if not tokens_equal(supplied, auth.session.csrf_token):
            raise APIError(403, "csrf_failed", "CSRF token missing or invalid.")
    return auth


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _user_out(user: models.User) -> schemas.UserOut:
    return schemas.UserOut.model_validate(user)


def _set_session_cookie(response: Response, raw_token: str) -> None:
    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_token,
        max_age=settings.session_ttl_hours * 3600,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
    )


def _clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.session_cookie_name,
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


def _write_audit(
    db: Session,
    user: models.User,
    action: str,
    entity_type: str,
    entity_id: str,
    old_value: dict[str, Any] | None,
    new_value: dict[str, Any] | None,
) -> None:
    db.add(
        models.AuditLog(
            company_id=user.company_id,
            actor_user_id=user.id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            old_value=old_value,
            new_value=new_value,
        )
    )


def _not_found(entity: str, identifier: str) -> APIError:
    return APIError(404, "not_found", f"{entity} not found.", {"id": identifier})


def _require_row(db: Session, model, identifier: str, entity: str):
    row = db.get(model, identifier)
    if row is None:
        raise _not_found(entity, identifier)
    return row


ERROR_RESPONSES = {
    401: {"model": schemas.ErrorResponse},
    403: {"model": schemas.ErrorResponse},
    404: {"model": schemas.ErrorResponse},
    422: {"model": schemas.ErrorResponse},
}

app = FastAPI(
    title="Aravali CEO Assistant API",
    version="1.0.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)
api = APIRouter(prefix="/api/v1", responses=ERROR_RESPONSES)


@app.exception_handler(APIError)
async def api_error_handler(_request: Request, exc: APIError):
    return _error_response(exc.status_code, exc.code, exc.message, exc.details)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_request: Request, exc: RequestValidationError):
    details = [
        {
            "loc": [str(part) for part in error.get("loc", [])],
            "msg": error.get("msg", "Invalid value"),
            "type": error.get("type", "value_error"),
        }
        for error in exc.errors()
    ]
    return _error_response(422, "validation_error", "Invalid request.", details)


@app.exception_handler(StarletteHTTPException)
async def http_error_handler(_request: Request, exc: StarletteHTTPException):
    code = "not_found" if exc.status_code == 404 else "http_error"
    message = "Not found." if exc.status_code == 404 else str(exc.detail)
    return _error_response(exc.status_code, code, message)


@app.exception_handler(Exception)
async def unhandled_error_handler(_request: Request, exc: Exception):
    logger.error("Unhandled server error: %s", type(exc).__name__)
    return _error_response(500, "internal_error", "Internal server error.")


@api.post("/auth/login", response_model=schemas.AuthResponse)
def login(payload: schemas.LoginRequest, response: Response, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.scalar(select(models.User).where(func.lower(models.User.email) == email))
    if user is None or not user.is_active or not verify_password(user.password_hash, payload.password):
        raise APIError(401, "invalid_credentials", "Invalid email or password.")
    raw_token = new_token()
    csrf_token = new_token()
    now = _now()
    db.query(models.Session).filter(
        models.Session.user_id == user.id,
        models.Session.expires_at <= now,
    ).delete(synchronize_session=False)
    session = models.Session(
        company_id=user.company_id,
        token_hash=hash_token(raw_token),
        user_id=user.id,
        csrf_token=csrf_token,
        expires_at=now + timedelta(hours=settings.session_ttl_hours),
    )
    db.add(session)
    db.commit()
    _set_session_cookie(response, raw_token)
    return schemas.AuthResponse(
        user=_user_out(user),
        csrf_token=csrf_token,
        demo_today=settings.demo_today,
    )


@api.get("/auth/session", response_model=schemas.SessionResponse)
def session_info(auth: AuthContext = Depends(require_auth)):
    return schemas.SessionResponse(
        user=_user_out(auth.user),
        csrf_token=auth.session.csrf_token,
        demo_today=settings.demo_today,
        authenticated=True,
    )


@api.post("/auth/logout", response_model=schemas.OkResponse)
def logout(response: Response, auth: AuthContext = Depends(require_csrf)):
    auth.db.delete(auth.session)
    auth.db.commit()
    _clear_session_cookie(response)
    return schemas.OkResponse(ok=True)


@api.get("/bootstrap", response_model=schemas.BootstrapResponse)
def bootstrap(auth: AuthContext = Depends(require_auth)):
    reader = WorkspaceReader(auth.db)
    data = reader.bootstrap_data()
    return {
        "user": _user_out(auth.user),
        "csrf_token": auth.session.csrf_token,
        "meta": {"demo_today": settings.demo_today, "timezone": settings.timezone},
        **data,
    }


@api.get("/company", response_model=dict[str, Any])
def get_company(auth: AuthContext = Depends(require_auth)):
    company = WorkspaceReader(auth.db).company()
    if company is None:
        raise _not_found("Company", "company")
    return company


@api.get("/contacts", response_model=list[dict[str, Any]])
def list_contacts(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).contacts()


@api.get("/contacts/{key}", response_model=dict[str, Any])
def get_contact(key: str, auth: AuthContext = Depends(require_auth)):
    contact = WorkspaceReader(auth.db).contact_by_key(key)
    if contact is None:
        raise _not_found("Contact", key)
    return contact


@api.get("/clients", response_model=list[dict[str, Any]])
def list_clients(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).clients()


@api.get("/emails", response_model=list[dict[str, Any]])
def list_emails(
    threadId: str | None = None,
    thread_id: str | None = None,
    label: str | None = None,
    mailbox: str | None = None,
    search: str | None = None,
    auth: AuthContext = Depends(require_auth),
):
    return WorkspaceReader(auth.db).emails(
        {
            "threadId": threadId,
            "thread_id": thread_id,
            "label": label,
            "mailbox": mailbox,
            "search": search,
        }
    )


@api.get("/emails/{email_id}", response_model=dict[str, Any])
def get_email(email_id: str, auth: AuthContext = Depends(require_auth)):
    email = WorkspaceReader(auth.db).email_by_id(email_id)
    if email is None:
        raise _not_found("Email", email_id)
    return email


@api.get("/threads", response_model=list[dict[str, Any]])
def list_threads(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).threads()


@api.get("/threads/{thread_id}", response_model=dict[str, Any])
def get_thread(thread_id: str, auth: AuthContext = Depends(require_auth)):
    thread = WorkspaceReader(auth.db).thread_by_id(thread_id)
    if thread is None:
        raise _not_found("Thread", thread_id)
    return thread


@api.get("/meetings", response_model=list[dict[str, Any]])
def list_meetings(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).meetings()


@api.get("/meetings/{meeting_id}", response_model=dict[str, Any])
def get_meeting(meeting_id: str, auth: AuthContext = Depends(require_auth)):
    meeting = WorkspaceReader(auth.db).meeting_by_id(meeting_id)
    if meeting is None:
        raise _not_found("Meeting", meeting_id)
    return meeting


@api.get("/chats", response_model=list[dict[str, Any]])
def list_chats(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).chats()


@api.get("/chats/{chat_ref}", response_model=dict[str, Any])
def get_chat(chat_ref: str, auth: AuthContext = Depends(require_auth)):
    chat = WorkspaceReader(auth.db).chat_by_id(chat_ref)
    if chat is None:
        raise _not_found("Chat", chat_ref)
    return chat


@api.get("/sms", response_model=list[dict[str, Any]])
def list_sms(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).sms()


@api.get("/sms/{sms_id}", response_model=dict[str, Any])
def get_sms(sms_id: str, auth: AuthContext = Depends(require_auth)):
    sms = WorkspaceReader(auth.db).sms_by_id(sms_id)
    if sms is None:
        raise _not_found("SMS", sms_id)
    return sms


@api.get("/calls", response_model=list[dict[str, Any]])
def list_calls(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).calls()


@api.get("/calls/{call_id}", response_model=dict[str, Any])
def get_call(call_id: str, auth: AuthContext = Depends(require_auth)):
    call = WorkspaceReader(auth.db).call_by_id(call_id)
    if call is None:
        raise _not_found("Call", call_id)
    return call


@api.get("/calendar-events", response_model=list[dict[str, Any]])
def list_calendar_events(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).calendar_events()


@api.get("/calendar-events/{event_id}", response_model=dict[str, Any])
def get_calendar_event(event_id: str, auth: AuthContext = Depends(require_auth)):
    event = WorkspaceReader(auth.db).calendar_event_by_id(event_id)
    if event is None:
        raise _not_found("Calendar event", event_id)
    return event


@api.get("/tasks", response_model=list[dict[str, Any]])
def list_tasks(
    status: str | None = None,
    ownerKey: str | None = None,
    owner_key: str | None = None,
    auth: AuthContext = Depends(require_auth),
):
    return WorkspaceReader(auth.db).tasks(
        {"status": status, "ownerKey": ownerKey, "owner_key": owner_key}
    )


@api.get("/tasks/{task_id}", response_model=dict[str, Any])
def get_task(task_id: str, auth: AuthContext = Depends(require_auth)):
    task = WorkspaceReader(auth.db).task_by_id(task_id)
    if task is None:
        raise _not_found("Task", task_id)
    return task


@api.get("/mail-threads", response_model=list[dict[str, Any]])
def list_mail_threads(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).mail_threads()


@api.get("/mail-threads/{thread_ref}", response_model=dict[str, Any])
def get_mail_thread(thread_ref: str, auth: AuthContext = Depends(require_auth)):
    thread = WorkspaceReader(auth.db).mail_thread_by_ref(thread_ref)
    if thread is None:
        raise _not_found("Mail thread", thread_ref)
    return thread


@api.get("/deadlines", response_model=list[dict[str, Any]])
def list_deadlines(
    date_filter: str | None = Query(default=None, alias="date"),
    auth: AuthContext = Depends(require_auth),
):
    deadlines = WorkspaceReader(auth.db).deadlines()
    if date_filter:
        deadlines = [item for item in deadlines if item.get("date") == date_filter]
    return deadlines


@api.get("/deadlines/{deadline_id}", response_model=dict[str, Any])
def get_deadline(deadline_id: str, auth: AuthContext = Depends(require_auth)):
    deadline = WorkspaceReader(auth.db).deadline_by_id(deadline_id)
    if deadline is None:
        raise _not_found("Deadline", deadline_id)
    return deadline


@api.get("/risks", response_model=list[dict[str, Any]])
def list_risks(
    severity: str | None = None,
    category: str | None = None,
    auth: AuthContext = Depends(require_auth),
):
    risks = WorkspaceReader(auth.db).risks()
    if severity:
        risks = [item for item in risks if item.get("severity") == severity]
    if category:
        risks = [item for item in risks if item.get("category") == category]
    return risks


@api.get("/risks/{risk_id}", response_model=dict[str, Any])
def get_risk(risk_id: str, auth: AuthContext = Depends(require_auth)):
    risk = WorkspaceReader(auth.db).risk_by_id(risk_id)
    if risk is None:
        raise _not_found("Risk", risk_id)
    return risk


@api.get("/briefings", response_model=list[dict[str, Any]])
def list_briefings(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).briefings()


@api.get("/briefings/event/{event_id}", response_model=dict[str, Any])
def get_briefing_for_event(event_id: str, auth: AuthContext = Depends(require_auth)):
    briefing = WorkspaceReader(auth.db).briefing_by_event(event_id)
    if briefing is None:
        raise _not_found("Briefing", event_id)
    return briefing


@api.get("/briefings/{briefing_id}", response_model=dict[str, Any])
def get_briefing(briefing_id: str, auth: AuthContext = Depends(require_auth)):
    briefing = WorkspaceReader(auth.db).briefing_by_id(briefing_id)
    if briefing is None:
        raise _not_found("Briefing", briefing_id)
    return briefing


@api.get("/sops", response_model=list[dict[str, Any]])
def list_sops(
    status: str | None = None,
    auth: AuthContext = Depends(require_auth),
):
    sops = WorkspaceReader(auth.db).sops()
    if status:
        sops = [item for item in sops if item.get("status") == status]
    return sops


@api.get("/sops/{sop_id}", response_model=dict[str, Any])
def get_sop(sop_id: str, auth: AuthContext = Depends(require_auth)):
    sop = WorkspaceReader(auth.db).sop_by_id(sop_id)
    if sop is None:
        raise _not_found("SOP", sop_id)
    return sop


@api.get("/competitors", response_model=list[dict[str, Any]])
def list_competitors(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).competitors()


@api.get("/competitors/{competitor_id}", response_model=dict[str, Any])
def get_competitor(competitor_id: str, auth: AuthContext = Depends(require_auth)):
    competitor = WorkspaceReader(auth.db).competitor_by_id(competitor_id)
    if competitor is None:
        raise _not_found("Competitor", competitor_id)
    return competitor


@api.get("/competitor-updates", response_model=list[dict[str, Any]])
def list_competitor_updates(
    competitorId: str | None = None,
    competitor_id: str | None = None,
    auth: AuthContext = Depends(require_auth),
):
    updates = WorkspaceReader(auth.db).competitor_updates()
    filter_id = competitorId or competitor_id
    if filter_id:
        updates = [item for item in updates if item.get("competitor_id") == filter_id]
    return updates


@api.get("/competitor-updates/{update_id}", response_model=dict[str, Any])
def get_competitor_update(update_id: str, auth: AuthContext = Depends(require_auth)):
    update = WorkspaceReader(auth.db).competitor_update_by_id(update_id)
    if update is None:
        raise _not_found("Competitor update", update_id)
    return update


@api.get("/initiatives", response_model=list[dict[str, Any]])
def list_initiatives(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).initiatives()


@api.get("/plant", response_model=schemas.PlantDataResponse)
def get_plant_data(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).plant_data()


@api.get("/plant/production", response_model=list[dict[str, Any]])
def list_plant_production(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).plant_production()


@api.get("/plant/die-life", response_model=list[dict[str, Any]])
def list_plant_die_life(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).plant_die_life()


@api.get("/plant/pm-schedule", response_model=list[dict[str, Any]])
def list_plant_pm_schedule(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).plant_pm_schedule()


@api.get("/plant/receivables", response_model=list[dict[str, Any]])
def list_plant_receivables(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).plant_receivables()


@api.get("/plant/steel-prices", response_model=list[dict[str, Any]])
def list_plant_steel_prices(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).plant_steel_prices()


@api.get("/plant/customer-schedule", response_model=list[dict[str, Any]])
def list_plant_customer_schedule(auth: AuthContext = Depends(require_auth)):
    return WorkspaceReader(auth.db).plant_customer_schedule()


@api.get("/sources/{source_id:path}", response_model=dict[str, Any])
def get_source(source_id: str, auth: AuthContext = Depends(require_auth)):
    source = WorkspaceReader(auth.db).source_by_id(source_id)
    if source is None:
        raise _not_found("Source", source_id)
    return source


@api.get("/audit-logs", response_model=list[schemas.AuditLogOut])
def list_audit_logs(
    limit: int = Query(default=100, ge=1, le=500),
    auth: AuthContext = Depends(require_auth),
):
    rows = auth.db.scalars(
        select(models.AuditLog).order_by(models.AuditLog.id.desc()).limit(limit)
    ).all()
    return [schemas.AuditLogOut.model_validate(row) for row in rows]


def _resolve_mail_thread(db: Session, ref: str) -> models.MailThread:
    thread = db.scalars(
        select(models.MailThread).where(
            (models.MailThread.id == ref) | (models.MailThread.thread_id == ref)
        )
    ).first()
    if thread is None:
        raise _not_found("Mail thread", ref)
    return thread


@api.patch("/mail-threads/{thread_ref}/reply", response_model=schemas.ThreadResponse)
def save_reply(
    thread_ref: str,
    payload: schemas.ReplyUpdateRequest,
    auth: AuthContext = Depends(require_csrf),
):
    db = auth.db
    thread = _resolve_mail_thread(db, thread_ref)
    state = db.get(models.ReplyState, thread.id)
    old_value = {
        "status": state.status if state else "draft",
        "text": state.text if state else (thread.data.get("suggestedReply") or ""),
    }
    new_value = {"status": "draft", "text": payload.text}
    if old_value != new_value:
        if state is None:
            state = models.ReplyState(
                mail_thread_id=thread.id,
                company_id=thread.company_id,
                status="draft",
                text=payload.text,
                updated_at=_now(),
            )
            db.add(state)
        else:
            state.status = "draft"
            state.text = payload.text
            state.updated_at = _now()
        _write_audit(db, auth.user, "reply.edit", "mail_thread", thread.id, old_value, new_value)
        db.commit()
    return {"thread": WorkspaceReader(db).mail_thread_by_ref(thread.id)}


@api.post("/mail-threads/{thread_ref}/reply/approve", response_model=schemas.ThreadResponse)
def approve_reply(thread_ref: str, auth: AuthContext = Depends(require_csrf)):
    db = auth.db
    thread = _resolve_mail_thread(db, thread_ref)
    state = db.get(models.ReplyState, thread.id)
    old_value = {
        "status": state.status if state else "draft",
        "text": state.text if state else (thread.data.get("suggestedReply") or ""),
    }
    new_value = {"status": "approved-demo", "text": old_value["text"]}
    if old_value != new_value:
        if state is None:
            state = models.ReplyState(
                mail_thread_id=thread.id,
                company_id=thread.company_id,
                status="approved-demo",
                text=old_value["text"],
                updated_at=_now(),
            )
            db.add(state)
        else:
            state.status = "approved-demo"
            state.updated_at = _now()
        _write_audit(db, auth.user, "reply.approve", "mail_thread", thread.id, old_value, new_value)
        db.commit()
    return {"thread": WorkspaceReader(db).mail_thread_by_ref(thread.id)}


def _next_task_id(db: Session) -> str:
    existing = set(db.scalars(select(models.Task.task_id).where(models.Task.task_id.like("TK%"))))
    n = 101
    while f"TK{n}" in existing:
        n += 1
    return f"TK{n}"


@api.post("/tasks", response_model=schemas.TaskResponse, status_code=201)
def create_task(payload: schemas.TaskCreateRequest, auth: AuthContext = Depends(require_csrf)):
    db = auth.db
    email = db.get(models.Email, payload.email_id)
    if email is None:
        raise _not_found("Email", payload.email_id)
    thread_query = select(models.MailThread)
    if payload.thread_id:
        thread = db.scalars(
            thread_query.where(
                (models.MailThread.id == payload.thread_id)
                | (models.MailThread.thread_id == payload.thread_id)
            )
        ).first()
    else:
        thread = db.scalars(
            thread_query.where(models.MailThread.thread_id == email.thread_id)
        ).first()
    if thread is None:
        raise _not_found("Mail thread", payload.thread_id or email.thread_id)
    if thread.thread_id != email.thread_id:
        raise APIError(422, "invalid_thread", "Email does not belong to the selected thread.")

    owner_key = payload.owner_key or thread.data.get("ownerId") or "vikram"
    contact = db.get(models.Contact, owner_key)
    if contact is None:
        raise APIError(422, "invalid_owner", "Unknown task owner.", {"owner_key": owner_key})
    due_date = payload.due_date or thread.data.get("dueDate") or settings.demo_today
    try:
        date.fromisoformat(due_date)
    except (TypeError, ValueError):
        raise APIError(422, "invalid_due_date", "due_date must be YYYY-MM-DD.")
    priority = payload.priority or thread.data.get("priority") or "medium"
    if priority not in {"critical", "high", "medium", "low"}:
        raise APIError(422, "invalid_priority", "Unknown task priority.")
    raw_title = payload.title if payload.title is not None else email.data.get("subject")
    title = str(raw_title or "Follow up email").strip()
    if not title:
        raise APIError(422, "invalid_title", "Task title cannot be empty.")

    related_targets = list(
        db.scalars(
            select(models.RecordLink.target_id)
            .where(
                models.RecordLink.owner_type == "email",
                models.RecordLink.owner_id == email.email_id,
                models.RecordLink.kind == "relatedIds",
            )
            .order_by(models.RecordLink.position)
        )
    )
    if email.email_id not in related_targets:
        related_targets.append(email.email_id)

    task_id = _next_task_id(db)
    next_sort_order = int(db.scalar(select(func.coalesce(func.max(models.Task.sort_order), 0))) or 0) + 1
    task_payload = {
        "task_id": task_id,
        "title": title,
        "owner": contact.data.get("name") or contact.data.get("key"),
        "ownerKey": owner_key,
        "dueDate": due_date,
        "status": "not_started",
        "priority": priority,
        "category": "Mail follow-up",
        "summary": f"Created from {email.email_id}: {email.data.get('subject')}",
        "blockers": [],
        "dependsOn": [],
        "nextStep": "Follow up the action requested in the source email.",
        "createdFrom": {
            "type": "email",
            "id": email.email_id,
            "threadId": thread.thread_id,
        },
        "demo": True,
    }
    task_row = models.Task(
        task_id=task_id,
        company_id=thread.company_id,
        access="business",
        sort_order=next_sort_order,
        status="not_started",
        owner_key=owner_key,
        priority=priority,
        due_date=due_date,
        data=task_payload,
    )
    db.add(task_row)
    db.add(
        models.SourceRegistry(
            source_id=task_id,
            company_id=thread.company_id,
            entity_type="task",
            access="business",
        )
    )
    db.flush()
    db.add(
        models.RecordLink(
            company_id=thread.company_id,
            owner_type="task",
            owner_id=task_id,
            kind="sourceIds",
            target_id=email.email_id,
            position=0,
        )
    )
    for position, target_id in enumerate(related_targets):
        db.add(
            models.RecordLink(
                company_id=thread.company_id,
                owner_type="task",
                owner_id=task_id,
                kind="relatedIds",
                target_id=target_id,
                position=position,
            )
        )
    audit_new = {
        **task_payload,
        "sourceIds": [email.email_id],
        "relatedIds": related_targets,
    }
    _write_audit(db, auth.user, "task.create", "task", task_id, None, audit_new)
    db.commit()
    return {"task": WorkspaceReader(db).task_by_id(task_id)}


@api.patch("/tasks/{task_id}/status", response_model=schemas.TaskResponse)
def update_task_status(
    task_id: str,
    payload: schemas.TaskStatusUpdateRequest,
    auth: AuthContext = Depends(require_csrf),
):
    db = auth.db
    task = _require_row(db, models.Task, task_id, "Task")
    old_status = task.status
    if old_status != payload.status:
        task.status = payload.status
        task.data = {**task.data, "status": payload.status}
        _write_audit(
            db,
            auth.user,
            "task.status",
            "task",
            task_id,
            {"status": old_status},
            {"status": payload.status},
        )
        db.commit()
    return {"task": WorkspaceReader(db).task_by_id(task_id)}


app.include_router(api)
