from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional

# Resolve .env path relative to this file → core/ → app/ → lorenth-backend/.env
_ENV_FILE = str(Path(__file__).resolve().parent.parent.parent / ".env")


class Settings(BaseSettings):
    """Application settings loaded from .env file."""

    # App Configuration
    APP_NAME: str = "Lorenth Research Intelligence Platform"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_HOST: str = "0.0.0.0"
    API_PORT: int = 8000
    FRONTEND_URL: str = "http://localhost:3000"

    # Database Configuration
    DATABASE_URL: str = "postgresql+asyncpg://user:password@localhost:5432/lorenth"
    DATABASE_ECHO: bool = False

    # Redis Configuration
    REDIS_URL: str = "redis://localhost:6379/0"

    # JWT Configuration
    JWT_SECRET: str = "your-secret-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_EXPIRE_MINUTES: int = 60
    JWT_REFRESH_EXPIRE_DAYS: int = 30

    # OAuth Configuration
    GOOGLE_CLIENT_ID: Optional[str] = None
    GOOGLE_CLIENT_SECRET: Optional[str] = None
    GOOGLE_REDIRECT_URI: Optional[str] = None

    # Anthropic Configuration
    ANTHROPIC_API_KEY: str = ""
    CLAUDE_MODEL: str = "claude-sonnet-4-6"
    CLAUDE_MAX_TOKENS: int = 16384

    # Stripe Configuration
    STRIPE_SECRET_KEY: Optional[str] = None
    STRIPE_WEBHOOK_SECRET: Optional[str] = None
    STRIPE_PRICE_STARTER_MONTHLY: Optional[str] = None
    STRIPE_PRICE_STARTER_YEARLY: Optional[str] = None
    STRIPE_PRICE_PRO_MONTHLY: Optional[str] = None
    STRIPE_PRICE_PRO_YEARLY: Optional[str] = None
    STRIPE_PRICE_TEAM_MONTHLY: Optional[str] = None
    STRIPE_PRICE_TEAM_YEARLY: Optional[str] = None
    STRIPE_PRICE_STUDIO_MONTHLY: Optional[str] = None
    STRIPE_PRICE_STUDIO_YEARLY: Optional[str] = None

    # Twilio Configuration
    TWILIO_ACCOUNT_SID: Optional[str] = None
    TWILIO_AUTH_TOKEN: Optional[str] = None
    TWILIO_VERIFY_SID: Optional[str] = None

    # External Data APIs
    FRED_API_KEY: Optional[str] = None
    DATA_GOV_IN_API_KEY: Optional[str] = None

    # Perplexity Search API (real-time grounding)
    PERPLEXITY_API_KEY: Optional[str] = None
    PERPLEXITY_MODEL: str = "sonar-pro"               # sonar-pro | sonar | sonar-reasoning-pro | sonar-deep-research
    PERPLEXITY_MAX_QUERIES: int = 12                  # parallel searches per report (increased for deeper coverage)
    PERPLEXITY_RECENCY_FILTER: str = "month"          # week | month | year
    PERPLEXITY_SEARCH_CONTEXT_SIZE: str = "high"      # low | medium | high — controls how many docs are retrieved per query
    PERPLEXITY_MAX_TOKENS_PER_QUERY: int = 1500       # tokens per Perplexity response (was 512, raised for richer answers)
    PERPLEXITY_USE_LLM_QUERIES: bool = True           # use Claude to generate search queries (smarter than rule-based)

    # reCAPTCHA Configuration
    RECAPTCHA_SECRET_KEY: Optional[str] = None

    model_config = SettingsConfigDict(
        env_file=_ENV_FILE,
        case_sensitive=True,
    )


# Export singleton instance
settings = Settings()
