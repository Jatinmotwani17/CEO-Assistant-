"""Backend maintenance CLI: import-data, seed-user, reset."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from sqlalchemy import select

from . import models
from .config import get_settings
from .db import SessionLocal
from .import_data import ImportValidationError, reset_demo, run_import
from .security import hash_password


def seed_ceo_user(session, settings=None) -> models.User:
    settings = settings or get_settings()
    email = settings.ceo_email.strip().lower()
    password = settings.ceo_password
    if not email:
        raise ValueError("CEO_EMAIL must be set in backend/.env")
    if not password:
        raise ValueError("CEO_PASSWORD must be set in backend/.env")
    company = session.scalars(select(models.Company).order_by(models.Company.company_id)).first()
    if company is None:
        raise RuntimeError("Company record missing. Run `python -m app.cli import-data` first.")
    user = session.scalar(select(models.User).where(models.User.email == email))
    password_hash = hash_password(password)
    if user is None:
        user = models.User(
            company_id=company.company_id,
            email=email,
            name=settings.ceo_name,
            title=settings.ceo_title,
            password_hash=password_hash,
            is_active=True,
        )
        session.add(user)
    else:
        user.company_id = company.company_id
        user.name = settings.ceo_name
        user.title = settings.ceo_title
        user.password_hash = password_hash
        user.is_active = True
    session.commit()
    return user


def _print_import_summary(summary: dict[str, int]) -> None:
    print(
        "Imported curated data: "
        f"{summary['records']} records from {summary['files']} files, "
        f"{summary['links']} links, {summary['segments']} meeting segments, "
        f"{summary['messages']} chat messages."
    )


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    sub = parser.add_subparsers(dest="command", required=True)

    import_parser = sub.add_parser("import-data", help="Import curated frontend/src/data JSON into PostgreSQL")
    import_parser.add_argument("--data-dir", type=Path, default=None)

    sub.add_parser("seed-user", help="Create or update the single CEO account from backend/.env")

    reset_parser = sub.add_parser("reset", help="Reset demo data to the imported seed state")
    reset_parser.add_argument("--yes", action="store_true", help="Skip the interactive confirmation")

    args = parser.parse_args(argv)
    settings = get_settings()

    if args.command == "import-data":
        data_dir = args.data_dir or settings.resolved_data_dir
        try:
            with SessionLocal() as session:
                summary = run_import(session, data_dir)
        except ImportValidationError as exc:
            print("Import FAILED. Fix these validation errors:", file=sys.stderr)
            for issue in exc.errors:
                print(f"  - {issue}", file=sys.stderr)
            return 1
        _print_import_summary(summary)
        return 0

    if args.command == "seed-user":
        try:
            with SessionLocal() as session:
                user = seed_ceo_user(session, settings)
        except (ValueError, RuntimeError) as exc:
            print(f"Seed user FAILED: {exc}", file=sys.stderr)
            return 1
        print(f"CEO user ready: {user.email}")
        return 0

    if args.command == "reset":
        if not args.yes:
            answer = input(
                "This deletes demo tasks/replies/audit changes and restores seed data. "
                "Type 'reset' to continue: "
            ).strip()
            if answer != "reset":
                print("Reset cancelled.")
                return 1
        try:
            with SessionLocal() as session:
                summary = reset_demo(session, settings.resolved_data_dir)
        except ImportValidationError as exc:
            print("Reset FAILED during import:", file=sys.stderr)
            for issue in exc.errors:
                print(f"  - {issue}", file=sys.stderr)
            return 1
        print("Demo state reset.")
        _print_import_summary(summary)
        return 0

    parser.print_help()
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
