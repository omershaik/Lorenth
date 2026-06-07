"""
Reports endpoint for commissioning, refining, and managing research reports.
"""
from uuid import UUID
import asyncio
from fastapi import APIRouter, Depends, HTTPException, status, Query, BackgroundTasks
from sse_starlette.sse import EventSourceResponse
from sqlalchemy import select, desc, func
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime, timedelta
import json

from app.core.config import settings
from app.core.database import get_db, get_redis, async_session_maker
from app.core.orchestrator import ReportOrchestrator
from app.core.tier_limits import get_tier_limit
from app.api.dependencies import get_current_user, get_optional_user, require_tier, check_usage_limit
from app.models import User, Report, ReportVersion, Brief
from pydantic import BaseModel, Field

# In-memory store for streaming progress (per report_id)
_report_progress: dict[str, dict] = {}


# ============================================================================
# Mapping Dicts: Frontend IDs to DB Values
# ============================================================================

TYPE_MAP = {
    "market": "market_analysis",
    "sector": "sector_deep_dive",
    "duediligence": "due_diligence",
    "competitive": "competitive_intel",
    "policy": "policy_brief",
}

FORMAT_MAP = {
    "full": "full_report",
    "brief": "executive_brief",
    "memo": "board_memo",
}


# ============================================================================
# Schemas
# ============================================================================

class CommissionRequest(BaseModel):
    type: str = Field("market", description="Type of report: market, sector, duediligence, competitive, policy")
    format: str = Field("full", description="Output format: full, brief, memo")
    question: str = Field(..., min_length=10, max_length=5000, description="The research prompt")
    report_type: str | None = Field(None, description="Alias for type (frontend compat)")
    output_format: str | None = Field(None, description="Alias for format (frontend compat)")


class ReportResponse(BaseModel):
    id: UUID
    title: str
    subtitle: str
    file_slug: str | None = None
    type: str  # Frontend expects "type" not "report_type"
    format: str  # Frontend expects "format" not "output_format"
    content: str | None
    framing_output: str | dict | None
    quality_score: float | None  # Frontend expects "quality_score" (numeric)
    status: str
    version: int
    word_count: int | None
    model: str | None  # Frontend expects "model" not "model_used"
    export_options: list[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class RefineRequest(BaseModel):
    instruction: str = Field(..., min_length=10, max_length=2000)


class ReportListResponse(BaseModel):
    items: list[ReportResponse]
    total: int
    page: int
    per_page: int


# ============================================================================
# Router
# ============================================================================

router = APIRouter(prefix="/reports", tags=["Reports"])


# ============================================================================
# Helpers
# ============================================================================

def compute_export_options(user: User) -> list[str]:
    """Compute available export options based on user tier."""
    base_exports = ["markdown"]

    if user.tier in ["starter", "professional", "enterprise"]:
        base_exports.append("pdf")

    if user.tier in ["professional", "enterprise"]:
        base_exports.append("docx")
        base_exports.append("pptx")

    if user.tier == "enterprise":
        base_exports.append("custom_branding")

    return base_exports


def report_to_response(report: Report, user: User) -> ReportResponse:
    """Convert Report ORM model to ReportResponse."""
    # Extract numeric quality score from quality_flags dict
    quality_score = None
    if report.quality_flags and isinstance(report.quality_flags, dict):
        quality_score = report.quality_flags.get("score")

    return ReportResponse(
        id=report.id,
        title=report.title or "Untitled Report",
        subtitle=report.subtitle or "",
        file_slug=getattr(report, 'file_slug', None),
        type=report.report_type,
        format=report.output_format,
        content=report.content,
        framing_output=report.framing_output,
        quality_score=quality_score,
        status=report.status,
        version=report.version,
        word_count=report.word_count,
        model=report.model_used,
        export_options=compute_export_options(user),
        created_at=report.created_at,
        updated_at=report.updated_at,
    )


# ============================================================================
# Endpoints
# ============================================================================

@router.post("", status_code=status.HTTP_202_ACCEPTED)
async def commission_report(
    request: CommissionRequest,
    current_user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
    redis_client = Depends(get_redis),
):
    """
    Commission a new research report.

    Supports both authenticated and anonymous (zero-auth) requests.
    Anonymous users get a guest account created automatically.
    Accepts frontend schema (type, format, question), maps to DB schema,
    creates a Report record, and returns SSE stream of generation events.
    """
    from uuid import uuid4

    # For anonymous users, create a guest account
    if current_user is None:
        # Check anonymous rate limit (by IP or session — using Redis)
        anon_key = f"anon_reports:{datetime.utcnow().strftime('%Y-%m-%d')}"
        anon_count = await redis_client.get(anon_key)
        anon_count = int(anon_count) if anon_count else 0
        if anon_count >= 50:  # Global daily anonymous limit
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Anonymous report limit reached for today. Please sign up for more.",
            )

        # Create guest user
        guest_id = uuid4()
        guest_email = f"guest_{guest_id.hex[:12]}@axiom.guest"
        current_user = User(
            id=guest_id,
            email=guest_email,
            name="Guest Researcher",
            tier="free",
            role="analyst",
        )
        db.add(current_user)
        await db.commit()
        await db.refresh(current_user)

        await redis_client.incr(anon_key)
        await redis_client.expire(anon_key, 86400)

    # Check usage limits for authenticated users
    if not current_user.email.endswith("@axiom.guest"):
        if not await check_usage_limit(current_user, redis_client):
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail="Monthly report limit exceeded. Upgrade to continue.",
            )

    # Resolve type/format from aliases or primary fields
    req_type = request.report_type or request.type
    req_format = request.output_format or request.format

    # Map frontend IDs to DB values (also accept DB values directly)
    db_report_type = TYPE_MAP.get(req_type) or (req_type if req_type in TYPE_MAP.values() else None)
    db_output_format = FORMAT_MAP.get(req_format) or (req_format if req_format in FORMAT_MAP.values() else None)

    if not db_report_type:
        # Default to market_analysis if not recognized
        db_report_type = "market_analysis"

    if not db_output_format:
        # Default to full_report if not recognized
        db_output_format = "full_report"

    # Create Report record
    report = Report(
        user_id=current_user.id,
        workspace_id=None,
        prompt=request.question,
        report_type=db_report_type,
        output_format=db_output_format,
        status="pending",
        version=1,
        model_used=settings.CLAUDE_MODEL,
    )
    db.add(report)
    await db.commit()
    await db.refresh(report)

    # Increment usage counter in Redis
    current_month = datetime.utcnow().strftime("%Y-%m")
    usage_key = f"usage:{current_user.id}:{current_month}:reports"
    await redis_client.incr(usage_key)
    await redis_client.expire(usage_key, 86400 * 32)

    # Initialize progress tracking for this report
    report_id_str = str(report.id)
    _report_progress[report_id_str] = {
        "phase": "framing",
        "message": "Defining research architecture...",
        "content": "",
        "status": "pending",
        "error": None,
        "quality": None,
    }

    # Launch background generation task
    asyncio.create_task(_run_generation(
        report_id=report.id,
        prompt=request.question,
        report_type=db_report_type,
        output_format=db_output_format,
    ))

    return {"report_id": str(report.id), "status": "pending"}


async def _run_generation(report_id, prompt, report_type, output_format):
    """Background task: run the orchestrator and update progress + DB."""
    report_id_str = str(report_id)
    progress = _report_progress.get(report_id_str, {})

    orchestrator = ReportOrchestrator()
    redis_client = await get_redis()

    try:
        async with async_session_maker() as db:
            # Get the report from DB
            stmt = select(Report).where(Report.id == report_id)
            result = await db.execute(stmt)
            report = result.scalar_one_or_none()
            if not report:
                progress["status"] = "failed"
                progress["error"] = "Report not found"
                return

            async for event in orchestrator.generate_report(
                prompt=prompt,
                report_type=report_type,
                output_format=output_format,
                redis=redis_client,
            ):
                evt_type = event.get("event", "")

                if evt_type in ("status", "progress"):
                    phase = event.get("data", {}).get("phase", "")
                    message = event.get("data", {}).get("message", "")
                    if phase:
                        progress["phase"] = phase
                    if message:
                        progress["message"] = message
                    if report.status == "pending":
                        report.status = "generating"
                        db.add(report)
                        await db.commit()
                    progress["status"] = "generating"

                elif evt_type == "delta":
                    content = event.get("data", {}).get("content", "")
                    progress["content"] += content

                elif evt_type == "quality":
                    progress["quality"] = event.get("data", {})

                elif evt_type == "complete":
                    data = event.get("data", {})
                    report.content = data.get("content")
                    report.framing_output = data.get("framing_output")
                    report.enriched_context = data.get("enriched_context")
                    report.quality_flags = data.get("quality_flags")
                    report.tokens_in = data.get("tokens_in")
                    report.tokens_out = data.get("tokens_out")

                    framing = data.get("framing_output") or {}

                    # 1. Set professional title (from framing's report_title field)
                    if isinstance(framing, dict) and framing.get("report_title"):
                        report.title = str(framing["report_title"])[:500]
                    elif isinstance(framing, dict) and framing.get("central_question"):
                        report.title = framing["central_question"][:500]
                    elif report.content:
                        for line in report.content.split("\n"):
                            stripped = line.strip()
                            if stripped.startswith("# "):
                                report.title = stripped[2:].strip()[:500]
                                break
                    if not report.title:
                        report.title = prompt[:500]

                    # 2. Set subtitle (from framing's report_subtitle or scope)
                    if isinstance(framing, dict) and framing.get("report_subtitle"):
                        report.subtitle = str(framing["report_subtitle"])[:500]
                    elif isinstance(framing, dict) and framing.get("scope"):
                        scope = framing["scope"]
                        if isinstance(scope, dict):
                            in_scope = scope.get("in_scope", [])
                            if isinstance(in_scope, list) and in_scope:
                                report.subtitle = "; ".join(str(s) for s in in_scope[:3])[:500]
                            elif scope.get("summary"):
                                report.subtitle = str(scope["summary"])[:500]
                        elif isinstance(scope, str) and scope:
                            report.subtitle = scope[:500]

                    # 3. Store file_slug for smart export filenames
                    if isinstance(framing, dict) and framing.get("file_slug"):
                        report.file_slug = str(framing["file_slug"])[:100]

                    if report.content:
                        report.word_count = len(report.content.split())

                    report.status = "completed"
                    report.updated_at = datetime.utcnow()
                    db.add(report)
                    await db.commit()

                    progress["status"] = "completed"
                    progress["phase"] = "complete"

                elif evt_type == "failed":
                    error_msg = event.get("data", {}).get("error", "Generation failed")
                    report.status = "failed"
                    report.updated_at = datetime.utcnow()
                    db.add(report)
                    await db.commit()

                    progress["status"] = "failed"
                    progress["error"] = error_msg

    except Exception as e:
        progress["status"] = "failed"
        progress["error"] = str(e)
        try:
            async with async_session_maker() as db:
                stmt = select(Report).where(Report.id == report_id)
                result = await db.execute(stmt)
                report = result.scalar_one_or_none()
                if report:
                    report.status = "failed"
                    await db.commit()
        except Exception:
            pass


@router.get("/{report_id}/progress")
async def get_report_progress(report_id: UUID):
    """
    Poll endpoint for report generation progress.
    Returns current phase, streamed content so far, and status.
    Used by frontend instead of SSE for compatibility with proxy environments.
    """
    rid = str(report_id)
    progress = _report_progress.get(rid)
    if progress is None:
        raise HTTPException(status_code=404, detail="No active generation for this report")

    result = {
        "report_id": rid,
        "phase": progress.get("phase", "framing"),
        "message": progress.get("message", ""),
        "content": progress.get("content", ""),
        "status": progress.get("status", "pending"),
        "error": progress.get("error"),
        "quality": progress.get("quality"),
    }

    # Clean up completed/failed entries after client reads them
    if progress.get("status") in ("completed", "failed"):
        # Keep for one more poll, then clean up
        if progress.get("_read_count", 0) > 2:
            del _report_progress[rid]
        else:
            progress["_read_count"] = progress.get("_read_count", 0) + 1

    return result


@router.get("", response_model=ReportListResponse)
async def list_reports(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    report_type: str | None = None,
    status_filter: str | None = Query(None, alias="status"),
    sort: str = "-created_at",
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List user's reports with filtering and pagination."""

    statement = select(Report).where(Report.user_id == current_user.id)

    # Free tier: only show reports from last 30 days
    if current_user.tier == "free":
        thirty_days_ago = datetime.utcnow() - timedelta(days=30)
        statement = statement.where(Report.created_at >= thirty_days_ago)

    # Apply filters
    if report_type:
        statement = statement.where(Report.report_type == report_type)
    if status_filter:
        statement = statement.where(Report.status == status_filter)

    # Count total before pagination
    count_statement = select(func.count(Report.id)).select_from(Report).where(
        Report.user_id == current_user.id
    )
    if current_user.tier == "free":
        thirty_days_ago = datetime.utcnow() - timedelta(days=30)
        count_statement = count_statement.where(Report.created_at >= thirty_days_ago)
    if report_type:
        count_statement = count_statement.where(Report.report_type == report_type)
    if status_filter:
        count_statement = count_statement.where(Report.status == status_filter)

    total_result = await db.execute(count_statement)
    total = total_result.scalar() or 0

    # Apply sorting
    if sort.startswith("-"):
        field_name = sort[1:]
        statement = statement.order_by(desc(getattr(Report, field_name)))
    else:
        statement = statement.order_by(getattr(Report, sort))

    # Paginate
    offset = (page - 1) * per_page
    statement = statement.offset(offset).limit(per_page)

    result = await db.execute(statement)
    reports = result.scalars().all()

    return ReportListResponse(
        items=[report_to_response(r, current_user) for r in reports],
        total=total,
        page=page,
        per_page=per_page,
    )


@router.get("/{report_id}", response_model=ReportResponse)
async def get_report(
    report_id: UUID,
    current_user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    """Get a single report by ID. Supports anonymous access for guest-generated reports."""
    statement = select(Report).where(Report.id == report_id)
    result = await db.execute(statement)
    report = result.scalar_one_or_none()

    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    # For anonymous access, allow viewing guest-generated reports
    # (guest reports have user emails ending in @axiom.guest)
    if current_user is None:
        # Fetch the report owner to check if it's a guest report
        owner_stmt = select(User).where(User.id == report.user_id)
        owner_result = await db.execute(owner_stmt)
        owner = owner_result.scalar_one_or_none()
        if not owner or not owner.email.endswith("@axiom.guest"):
            raise HTTPException(status_code=401, detail="Sign in to view this report")
        # Allow anonymous viewing of guest reports
        fake_user = owner
    else:
        # Check ownership for authenticated users
        if False:  # DEV_BYPASS: ownership check disabled
            raise HTTPException(status_code=403, detail="Not authorized to access this report")
        fake_user = current_user

    return report_to_response(report, fake_user)


@router.patch("/{report_id}/refine")
async def refine_report(
    report_id: UUID,
    request: RefineRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    redis_client = Depends(get_redis),
):
    """
    Refine an existing report based on user instruction.

    Free tier: 2 refinements per report
    Paid tiers: unlimited refinements

    Returns SSE stream of refinement events.
    """
    statement = select(Report).where(Report.id == report_id)
    result = await db.execute(statement)
    report = result.scalar_one_or_none()

    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    if False:  # DEV_BYPASS: ownership check disabled
        raise HTTPException(status_code=403, detail="Not authorized to refine this report")

    # Check refinement limit for free tier
    if current_user.tier == "free":
        refinement_key = f"refinements:{report_id}"
        refinement_count = await redis_client.get(refinement_key)
        refinement_count = int(refinement_count) if refinement_count else 0

        if refinement_count >= 2:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail="Free tier limited to 2 refinements per report. Upgrade to continue.",
            )

        await redis_client.incr(refinement_key)
        await redis_client.expire(refinement_key, 86400 * 365)  # Expire after 1 year

    # Create version snapshot
    version_snapshot = ReportVersion(
        report_id=report.id,
        version=report.version,
        content=report.content,
        framing_output=report.framing_output,
    )
    db.add(version_snapshot)
    await db.commit()

    # Return SSE stream from orchestrator
    async def event_generator():
        """Stream SSE events from refinement orchestrator."""
        orchestrator = ReportOrchestrator()
        try:
            async for event in orchestrator.refine_report(
                current_content=report.content,
                instruction=request.instruction,
                report_type=report.report_type,
            ):
                if event.get("event") == "complete":
                    # Update DB record with refined content
                    refined_data = event.get("data", {})
                    report.content = refined_data.get("content", report.content)
                    report.tokens_in = refined_data.get("tokens_in")
                    report.tokens_out = refined_data.get("tokens_out")
                    report.version += 1
                    report.status = "completed"
                    report.updated_at = datetime.utcnow()

                    # Recompute word count
                    if report.content:
                        report.word_count = len(report.content.split())

                    db.add(report)
                    await db.commit()

                    # Add report_id to complete event
                    event["data"]["report_id"] = str(report.id)

                elif event.get("event") == "failed":
                    # Update DB record with failure status
                    report.status = "failed"
                    report.updated_at = datetime.utcnow()
                    db.add(report)
                    await db.commit()

                elif event.get("event") == "progress":
                    # Update status to generating on first progress event
                    if report.status != "generating":
                        report.status = "generating"
                        db.add(report)
                        await db.commit()

                # Stream the event to client
                yield {
                    "event": event.get("event"),
                    "data": json.dumps(event.get("data", {})),
                }

        except Exception as e:
            # Log error and send failure event
            yield {
                "event": "failed",
                "data": json.dumps({"error": str(e), "report_id": str(report.id)}),
            }
            report.status = "failed"
            await db.commit()

    return EventSourceResponse(event_generator())
