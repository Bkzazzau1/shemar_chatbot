from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="SHEMAR_", extra="ignore")

    database_url: str = "sqlite:///./shemar-dev.db"
    jwt_secret: str = ""
    token_hours: int = 12
    customer_token_days: int = 30
    cors_origins: str = "http://localhost:5173"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    paystack_secret_key: str = ""
    paystack_callback_url: str = "https://shemar.store/"
    docs: bool = False
    # Product photos uploaded from the admin page: where they are saved, and the address they are served at.
    uploads_dir: str = "./uploads"
    media_url: str = "http://localhost:8040/media"
    # Order alerts by email. Port 465 uses SSL from the start; any other port uses STARTTLS.
    smtp_host: str = ""
    smtp_port: int = 465
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    order_alert_to: str = ""

    @property
    def alert_recipients(self) -> list[str]:
        return [a.strip() for a in self.order_alert_to.split(",") if a.strip()]

    @property
    def origins(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    if len(settings.jwt_secret) < 32:
        raise RuntimeError("SHEMAR_JWT_SECRET must be set to at least 32 characters")
    return settings
