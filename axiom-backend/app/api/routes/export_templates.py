"""
Export Template endpoints — upload, list versions, set active, restore previous version.

Routes:
  POST   /export-templates/upload            Upload a new PPTX or DOCX template
  POST   /export-templates/pdf-settings      Save PDF settings as a new template version
  GET    /export-templates/{format}/versions List all versions for a format (pptx|docx|pdf)
  GET    /export-templates/{format}/active   Get the currently active template version
  POST   /export-templates/{version_id}/restore  Restore a previous version as active
  DELETE /export-templates/{version_id}      Delete a specific version
"""
import json
import os
import logging
from uuid import UUID
from datetime import datetime
from pathlib import Path
from typing import Optional, List

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from pydantic import BaseModel

from app.api.dependencies import get_current_user
from app.core.database import get_db
from app.models import User, ExportTemplate
from app.models.workspace import Workspace

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/export-templates", tags=["Export Templates"])

ALLOWED_FORMATS = {"pptx", "docx", "pdf"}
ALLOWED_MIME = {
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB


# ============================================================================
# Schemas
# ============================================================================

class TemplateVersionResponse(BaseModel):
    id: UUID
    format: str
    version_number: int
    original_filename: Optional[str]
    file_size_bytes: Optional[int]
    change_note: Optional[str]
    is_active: bool
    uploaded_by_name: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class PDFSettingsRequest(BaseModel):
    bg_color: str = "#1a1a1a"
    accent_color: str = "#c9a84c"
    logo_position: str = "top-left"
    page_size: str = "A4"
    orientation: str = "Portrait"
    margin_top: int = 20
    margin_bottom: int = 20
    margin_left: int = 25
    margin_right: int = 25
    show_header: bool = True
    show_footer: bool = True
    include_toc: bool = True
    watermark: bool = False
    heading_font: str = "Inter"
    body_font: str = "Inter"
    base_font_size: str = "11"
    line_spacing: str = "1.5"
    change_note: Optional[str] = None


class RestoreResponse(BaseModel):
    message: str
    active_version_id: UUID
    version_number: int


# ============================================================================
# Helpers
# ============================================================================

def get_template_dir() -> Path:
    template_dir = Path("/tmp/lorenth_templates")
    template_dir.mkdir(parents=True, exist_ok=True)
    return template_dir


async def get_workspace_for_user(user: User, db: AsyncSession) -> Workspace:
    """Get the primary workspace for the current user's org."""
    result = await db.execute(
        select(Workspace).where(Workspace.org_id == user.org_id).limit(1)
    )
    workspace = result.scalar_one_or_none()
    if not workspace:
        raise HTTPException(status_code=404, detail="No workspace found for your organisation")
    return workspace


async def get_next_version_number(workspace_id: UUID, fmt: str, db: AsyncSession) -> int:
    result = await db.execute(
        select(func.max(ExportTemplate.version_number)).where(
            and_(
                ExportTemplate.workspace_id == workspace_id,
                ExportTemplate.format == fmt,
            )
        )
    )
    current_max = result.scalar()
    return (current_max or 0) + 1


async def deactivate_current_active(workspace_id: UUID, fmt: str, db: AsyncSession):
    """Set is_active=False for the current active template of this format."""
    result = await db.execute(
        select(ExportTemplate).where(
            and_(
                ExportTemplate.workspace_id == workspace_id,
                ExportTemplate.format == fmt,
                ExportTemplate.is_active == True,
            )
        )
    )
    current = result.scalar_one_or_none()
    if current:
        current.is_active = False


def build_response(tmpl: ExportTemplate) -> TemplateVersionResponse:
    uploaded_by_name = None
    if tmpl.uploaded_by:
        uploaded_by_name = tmpl.uploaded_by.name
    return TemplateVersionResponse(
        id=tmpl.id,
        format=tmpl.format,
        version_number=tmpl.version_number,
        original_filename=tmpl.original_filename,
        file_size_bytes=tmpl.file_size_bytes,
        change_note=tmpl.change_note,
        is_active=tmpl.is_active,
        uploaded_by_name=uploaded_by_name,
        created_at=tmpl.created_at,
    )


# ============================================================================
# Endpoints
# ============================================================================

@router.post("/upload", response_model=TemplateVersionResponse, status_code=status.HTTP_201_CREATED)
async def upload_template(
    file: UploadFile = File(...),
    format: str = Form(...),
    change_note: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Upload a new PPTX or DOCX branded template.

    - Validates file format and size
    - Deactivates the current active version
    - Saves file to disk and creates a new ExportTemplate record as active
    """
    fmt = format.lower()
    if fmt not in {"pptx", "docx"}:
        raise HTTPException(status_code=400, detail="format must be 'pptx' or 'docx'")

    # Validate file extension
    ext = Path(file.filename or "").suffix.lower().lstrip(".")
    if ext != fmt:
        raise HTTPException(
            status_code=400,
            detail=f"File extension .{ext} does not match declared format {fmt}",
        )

    # Read file content and check size
    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size of 50MB",
        )

    workspace = await get_workspace_for_user(current_user, db)
    next_version = await get_next_version_number(workspace.id, fmt, db)

    # Save file to disk
    template_dir = get_template_dir()
    safe_name = f"{workspace.id}_{fmt}_v{next_version}_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}.{fmt}"
    filepath = template_dir / safe_name

    try:
        with open(filepath, "wb") as f:
            f.write(content)
    except Exception as e:
        logger.error(f"Failed to save template file: {e}")
        raise HTTPException(status_code=500, detail="Failed to save template file")

    # Deactivate the current active version
    await deactivate_current_active(workspace.id, fmt, db)

    # Create new template record
    tmpl = ExportTemplate(
        workspace_id=workspace.id,
        uploaded_by_id=current_user.id,
        format=fmt,
        version_number=next_version,
        change_note=change_note,
        file_path=str(filepath),
        original_filename=file.filename,
        file_size_bytes=len(content),
        is_active=True,
    )
    db.add(tmpl)
    await db.commit()
    await db.refresh(tmpl, attribute_names=["uploaded_by"])

    return build_response(tmpl)


@router.post("/pdf-settings", response_model=TemplateVersionResponse, status_code=status.HTTP_201_CREATED)
async def save_pdf_settings(
    payload: PDFSettingsRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Save a new set of PDF export settings as a versioned template record.

    No file upload required — settings are stored as a JSON blob.
    Deactivates any previous active PDF template.
    """
    workspace = await get_workspace_for_user(current_user, db)
    next_version = await get_next_version_number(workspace.id, "pdf", db)

    settings_dict = payload.dict(exclude={"change_note"})
    settings_json = json.dumps(settings_dict)

    await deactivate_current_active(workspace.id, "pdf", db)

    tmpl = ExportTemplate(
        workspace_id=workspace.id,
        uploaded_by_id=current_user.id,
        format="pdf",
        version_number=next_version,
        change_note=payload.change_note,
        file_path=None,
        original_filename=None,
        file_size_bytes=None,
        pdf_settings=settings_json,
        is_active=True,
    )
    db.add(tmpl)
    await db.commit()
    await db.refresh(tmpl, attribute_names=["uploaded_by"])

    return build_response(tmpl)


@router.get("/{format}/versions", response_model=List[TemplateVersionResponse])
async def list_versions(
    format: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    List all uploaded versions for a specific format, newest first.
    """
    fmt = format.lower()
    if fmt not in ALLOWED_FORMATS:
        raise HTTPException(status_code=400, detail=f"Invalid format. Must be one of: {ALLOWED_FORMATS}")

    workspace = await get_workspace_for_user(current_user, db)

    result = await db.execute(
        select(ExportTemplate)
        .where(
            and_(
                ExportTemplate.workspace_id == workspace.id,
                ExportTemplate.format == fmt,
            )
        )
        .order_by(ExportTemplate.version_number.desc())
    )
    templates = result.scalars().all()

    # Eager-load uploaded_by names
    responses = []
    for t in templates:
        await db.refresh(t, attribute_names=["uploaded_by"])
        responses.append(build_response(t))

    return responses


@router.get("/{format}/active", response_model=TemplateVersionResponse)
async def get_active_version(
    format: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Get the currently active template version for a given format.
    """
    fmt = format.lower()
    if fmt not in ALLOWED_FORMATS:
        raise HTTPException(status_code=400, detail=f"Invalid format")

    workspace = await get_workspace_for_user(current_user, db)

    result = await db.execute(
        select(ExportTemplate).where(
            and_(
                ExportTemplate.workspace_id == workspace.id,
                ExportTemplate.format == fmt,
                ExportTemplate.is_active == True,
            )
        )
    )
    tmpl = result.scalar_one_or_none()

    if not tmpl:
        raise HTTPException(status_code=404, detail=f"No active {fmt} template found")

    await db.refresh(tmpl, attribute_names=["uploaded_by"])
    return build_response(tmpl)


@router.post("/{version_id}/restore", response_model=RestoreResponse)
async def restore_version(
    version_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Restore a previous template version as the active one.

    Deactivates the current active version and sets the target version as active.
    The current version is preserved in history.
    """
    result = await db.execute(
        select(ExportTemplate).where(ExportTemplate.id == version_id)
    )
    target = result.scalar_one_or_none()

    if not target:
        raise HTTPException(status_code=404, detail="Template version not found")

    workspace = await get_workspace_for_user(current_user, db)

    if target.workspace_id != workspace.id:
        raise HTTPException(status_code=403, detail="Not authorized to restore this template")

    if target.is_active:
        return RestoreResponse(
            message="This version is already active",
            active_version_id=target.id,
            version_number=target.version_number,
        )

    # Deactivate current active
    await deactivate_current_active(workspace.id, target.format, db)

    # Activate target
    target.is_active = True
    await db.commit()

    return RestoreResponse(
        message=f"Successfully restored to version {target.version_number}",
        active_version_id=target.id,
        version_number=target.version_number,
    )


@router.delete("/{version_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_version(
    version_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Delete a specific template version. Cannot delete the active version.
    """
    result = await db.execute(
        select(ExportTemplate).where(ExportTemplate.id == version_id)
    )
    tmpl = result.scalar_one_or_none()

    if not tmpl:
        raise HTTPException(status_code=404, detail="Template version not found")

    workspace = await get_workspace_for_user(current_user, db)
    if tmpl.workspace_id != workspace.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    if tmpl.is_active:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete the active template version. Restore another version first.",
        )

    # Remove file from disk if it exists
    if tmpl.file_path:
        try:
            Path(tmpl.file_path).unlink(missing_ok=True)
        except Exception:
            pass  # Non-fatal; proceed with DB deletion

    await db.delete(tmpl)
    await db.commit()
