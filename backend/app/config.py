from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="SHEMAR_", extra="ignore")

    database_url: str = "sqlite:///./shemar-dev.db"
    jwt_secret: str = ""
    token_hours: int = 12
    cors_origins: str = "http://localhost:5173"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    paystack_secret_key: str = ""
    paystack_callback_url: str = "https://shemar.store/"
    docs: bool = False

    @property
    def origins(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    if len(settings.jwt_secret) < 32:
        raise RuntimeError("SHEMAR_JWT_SECRET must be set to at least 32 characters")
    return settings
