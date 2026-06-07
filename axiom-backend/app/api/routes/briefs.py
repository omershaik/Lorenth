"""
Brief Library endpoint for managing research brief templates.
"""
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import desc, or_, select
from pydantic import BaseModel, ConfigDict
from datetime import datetime

from app.api.dependencies import get_current_user, require_tier
from app.core.database import get_db
from app.models import User, Brief


# ============================================================================
# Utilities
# ============================================================================

def to_camel(string: str) -> str:
    """Convert snake_case to camelCase."""
    components = string.split('_')
    return components[0] + ''.join(x.title() for x in components[1:])


# ============================================================================
# Schemas
# ============================================================================

class BriefResponse(BaseModel):
    model_config = ConfigDict(
        from_attributes=True,
        alias_generator=to_camel,
        populate_by_name=True
    )

    id: UUID
    title: str
    central_question: str
    practice_area: str | None = None
    framework: str | None = None
    tags: list[str] | None = None
    fork_count: int
    created_at: datetime


class BriefListResponse(BaseModel):
    items: list[BriefResponse]
    total: int
    page: int
    per_page: int


class ForkBriefRequest(BaseModel):
    """Request to fork brief into new commission."""
    pass


class CommissionRequestFromBrief(BaseModel):
    """Pre-populated commission request from brief."""
    prompt: str
    report_type: str
    output_format: str
    config: dict


# ============================================================================
# Router
# ============================================================================

router = APIRouter(prefix="/briefs", tags=["Brief Library"])


# ============================================================================
# Endpoints
# ============================================================================

@router.get("", response_model=BriefListResponse)
async def list_briefs(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    practice_area: str | None = None,
    tags: str | None = None,  # Comma-separated
    search: str | None = None,
    sort: str = "-created_at",
    current_user: User = Depends(require_tier("starter", "professional", "enterprise")),
    db: AsyncSession = Depends(get_db),
):
    """
    List brief templates available to user.

    Requires starter tier or higher.
    """
    stmt = select(Brief)

    # Apply filters
    if practice_area:
        stmt = stmt.where(Brief.practice_area == practice_area)

    if tags:
        tag_list = [t.strip() for t in tags.split(",")]
        for tag in tag_list:
            stmt = stmt.where(Brief.tags.contains([tag]))

    if search:
        stmt = stmt.where(
            or_(
                Brief.title.ilike(f"%{search}%"),
                Brief.central_question.ilike(f"%{search}%"),
            )
        )

    # Count total before pagination
    count_result = await db.execute(select(Brief))
    total = len(count_result.all())

    # Apply sorting
    if sort.startswith("-"):
        field_name = sort[1:]
        stmt = stmt.order_by(desc(getattr(Brief, field_name)))
    else:
        stmt = stmt.order_by(getattr(Brief, sort))

    # Paginate
    offset = (page - 1) * per_page
    stmt = stmt.offset(offset).limit(per_page)

    result = await db.execute(stmt)
    briefs = result.scalars().all()

    return BriefListResponse(
        items=[BriefResponse.model_validate(b) for b in briefs],
        total=total,
        page=page,
        per_page=per_page,
    )


@router.get("/{brief_id}", response_model=BriefResponse)
async def get_brief(
    brief_id: UUID,
    current_user: User = Depends(require_tier("starter", "professional", "enterprise")),
    db: AsyncSession = Depends(get_db),
):
    """Get a single brief template by ID."""
    stmt = select(Brief).where(Brief.id == brief_id)
    result = await db.execute(stmt)
    brief = result.scalar_one_or_none()

    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found")

    return BriefResponse.model_validate(brief)


@router.post("/{brief_id}/fork", response_model=CommissionRequestFromBrief)
async def fork_brief(
    brief_id: UUID,
    request: ForkBriefRequest,
    current_user: User = Depends(require_tier("professional", "enterprise")),
    db: AsyncSession = Depends(get_db),
):
    """
    Fork a brief template into a new commission.

    Requires professional tier or higher.
    Returns a pre-populated CommissionRequest based on the brief's configuration.
    """
    stmt = select(Brief).where(Brief.id == brief_id)
    result = await db.execute(stmt)
    brief = result.scalar_one_or_none()

    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found")

    framework_config = brief.framework or {}
    if isinstance(framework_config, str):
        import json
        framework_config = json.loads(framework_config)

    return CommissionRequestFromBrief(
        prompt=brief.central_question,
        report_type=framework_config.get("report_type", "market_analysis"),
        output_format=framework_config.get("output_format", "markdown"),
        config=framework_config,
    )
