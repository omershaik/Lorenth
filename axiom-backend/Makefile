.PHONY: help dev docker-up docker-down docker-logs migrate migration test lint format clean install

# ============================================================================
# Variables
# ============================================================================

PYTHON := python3
PIP := pip3
UVICORN := uvicorn
PYTEST := pytest
RUFF := ruff
ALEMBIC := alembic

# ============================================================================
# Default target
# ============================================================================

help:
	@echo "Lorenth Research Intelligence Platform - Development Commands"
	@echo ""
	@echo "Setup:"
	@echo "  make install          Install Python dependencies"
	@echo "  make migrate          Run Alembic migrations"
	@echo "  make migration msg=X  Create new migration with message X"
	@echo ""
	@echo "Development:"
	@echo "  make dev              Run development server (hot reload)"
	@echo "  make lint             Run Ruff linter"
	@echo "  make format           Format code with Ruff"
	@echo "  make test             Run pytest tests"
	@echo ""
	@echo "Docker:"
	@echo "  make docker-up        Start Docker services"
	@echo "  make docker-down      Stop Docker services"
	@echo "  make docker-logs      View Docker logs"
	@echo "  make docker-build     Build Docker image"
	@echo ""
	@echo "Utilities:"
	@echo "  make clean            Remove cache and temp files"
	@echo "  make shell            Start Python shell with app context"

# ============================================================================
# Setup Commands
# ============================================================================

install:
	$(PIP) install -r requirements.txt

migrate:
	$(ALEMBIC) upgrade head

migration:
	@if [ -z "$(msg)" ]; then \
		echo "Error: msg parameter required. Usage: make migration msg='Migration description'"; \
		exit 1; \
	fi
	$(ALEMBIC) revision --autogenerate -m "$(msg)"

# ============================================================================
# Development Commands
# ============================================================================

dev:
	$(UVICORN) app.main:app --reload --host 0.0.0.0 --port 8000

test:
	$(PYTEST) tests/ -v --tb=short

lint:
	$(RUFF) check app/ tests/

format:
	$(RUFF) format app/ tests/

# ============================================================================
# Docker Commands
# ============================================================================

docker-build:
	docker-compose build

docker-up:
	docker-compose up -d
	@echo "Lorenth API services starting..."
	@echo "API:      http://localhost:8000"
	@echo "Docs:     http://localhost:8000/docs"
	@echo "Postgres: localhost:5432"
	@echo "Redis:    localhost:6379"

docker-down:
	docker-compose down

docker-logs:
	docker-compose logs -f api

docker-ps:
	docker-compose ps

docker-shell:
	docker-compose exec api /bin/bash

docker-migrate:
	docker-compose exec api alembic upgrade head

# ============================================================================
# Utility Commands
# ============================================================================

clean:
	find . -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true
	find . -type f -name "*.pyc" -delete
	find . -type d -name ".pytest_cache" -exec rm -rf {} + 2>/dev/null || true
	find . -type d -name ".ruff_cache" -exec rm -rf {} + 2>/dev/null || true
	find . -type d -name ".mypy_cache" -exec rm -rf {} + 2>/dev/null || true
	rm -rf .coverage htmlcov/ dist/ build/ *.egg-info 2>/dev/null || true

shell:
	$(PYTHON) -c "from app.main import app; from app.core.database import SessionLocal; db = SessionLocal(); print('Python shell ready')" && $(PYTHON)

# ============================================================================
# Development Setup
# ============================================================================

setup: clean install
	@echo "Lorenth development environment ready!"
	@echo "Run 'make dev' to start the development server"
	@echo "Run 'make docker-up' to start with Docker"

# ============================================================================
# Production Commands (Use with caution)
# ============================================================================

prod-build:
	docker build -t lorenth-api:latest -t lorenth-api:prod .

prod-up:
	docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d

.DEFAULT_GOAL := help
