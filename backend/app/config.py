from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent


class Settings(BaseSettings):
    app_env: str = "development"
    database_url: str = (
        "postgresql+psycopg://aravali:change-me-local-dev@localhost:5433/aravali_ceo"
    )
    test_database_url: str = (
        "postgresql+psycopg://aravali:change-me-local-dev@localhost:5433/aravali_ceo_test"
    )

    ceo_email: str = "vikram.shekhawat@aravaliforge.example"
    ceo_name: str = "Vikram Shekhawat"
    ceo_title: str = "MD & CEO"
    ceo_password: str = ""

    cookie_secure: bool = False
    session_ttl_hours: int = 8
    session_cookie_name: str = "aravali_session"
    csrf_header_name: str = "X-CSRF-Token"

    demo_today: str = "2026-11-30"
    timezone: str = "Asia/Kolkata"
    data_dir: str = str(REPO_ROOT / "frontend" / "src" / "data")

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def resolved_data_dir(self) -> Path:
        path = Path(self.data_dir)
        if not path.is_absolute():
            path = (BACKEND_DIR / path).resolve()
        return path


@lru_cache
def get_settings() -> Settings:
    return Settings()
