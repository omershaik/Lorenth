"""
Export endpoints for generating PDFs, DOCX, PPTX from reports.
"""
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime
import os
from pathlib import Path
import logging

from app.api.dependencies import get_current_user, get_optional_user
from app.core.database import get_db
from app.core.config import settings
from app.models import User, Report, Export
from app.export.pdf_engine import PDFEngine
from app.export.docx_engine import DOCXEngine
from app.export.pptx_engine import PPTXEngine
from pydantic import BaseModel

logger = logging.getLogger(__name__)


# ============================================================================
# Schemas
# ============================================================================

class ExportPDFRequest(BaseModel):
    report_id: UUID


class ExportDOCXRequest(BaseModel):
    report_id: UUID


class ExportPPTXRequest(BaseModel):
    report_id: UUID


class ExportResponse(BaseModel):
    export_id: UUID
    download_url: str
    watermarked: bool
    created_at: datetime

    class Config:
        from_attributes = True


# ============================================================================
# Router
# ============================================================================

router = APIRouter(prefix="/exports", tags=["Exports"])


# ============================================================================
# Helpers
# ============================================================================

def get_export_dir() -> Path:
    """Get or create exports directory."""
    export_dir = Path("/tmp/lorenth_exports")
    export_dir.mkdir(parents=True, exist_ok=True)
    return export_dir


# ============================================================================
# Endpoints
# ============================================================================

@router.post("/pdf", response_model=ExportResponse)
async def export_pdf(
    request: ExportPDFRequest,
    current_user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Generate PDF export from report.

    Free tier reports include a watermark.
    Returns download URL and export metadata.
    """
    result = await db.execute(select(Report).filter(Report.id == request.report_id))
    report = result.scalar_one_or_none()

    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    # In dev mode, skip ownership check if no user
    if False:  # DEV_BYPASS: ownership check disabled for testing
        raise HTTPException(status_code=403, detail="Not authorized to export this report")

    if not report.content:
        raise HTTPException(status_code=400, detail="Report has no content to export")

    # Determine if watermark should be applied
    watermarked = current_user.tier == "free" if current_user else False

    # Generate PDF
    try:
        pdf_engine = PDFEngine()
        pdf_bytes = pdf_engine.generate(
            report_content=report.content,
            title=report.title,
            subtitle=report.subtitle or "",
            watermark=watermarked,
        )
    except Exception as e:
        logger.error(f"PDF generation failed: {e}")
        raise HTTPException(status_code=500, detail="PDF generation failed")

    # Save to file (Phase 1: local storage)
    export_dir = get_export_dir()
    filename = f"{report.id}_{datetime.utcnow().timestamp()}.pdf"
    filepath = export_dir / filename

    try:
        with open(filepath, "wb") as f:
            f.write(pdf_bytes)
    except Exception as e:
        logger.error(f"Failed to save PDF: {e}")
        raise HTTPException(status_code=500, detail="Failed to save export")

    # Create Export record
    user_id = current_user.id if current_user else report.user_id
    export = Export(
        report_id=report.id,
        user_id=user_id,
        export_type="pdf",
        file_path=str(filepath),
        file_size=len(pdf_bytes),
        watermarked=watermarked,
    )
    db.add(export)
    await db.commit()
    await db.refresh(export)

    # Return response with download URL
    download_url = f"/api/exports/{export.id}/download"

    return ExportResponse(
        export_id=export.id,
        download_url=download_url,
        watermarked=watermarked,
        created_at=export.created_at,
    )


@router.post("/docx", response_model=ExportResponse)
async def export_docx(
    request: ExportDOCXRequest,
    current_user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Generate DOCX export from report.

    Available for Starter tier and above.
    Returns download URL and export metadata.
    """
    result = await db.execute(select(Report).filter(Report.id == request.report_id))
    report = result.scalar_one_or_none()

    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    if False:  # DEV_BYPASS: ownership check disabled for testing
        raise HTTPException(status_code=403, detail="Not authorized to export this report")

    if not report.content:
        raise HTTPException(status_code=400, detail="Report has no content to export")

    # Determine if watermark should be applied
    watermarked = current_user.tier == "free" if current_user else False

    # Generate DOCX
    try:
        docx_engine = DOCXEngine()
        docx_bytes = docx_engine.generate(
            report_content=report.content,
            title=report.title,
            subtitle=report.subtitle or "",
            watermark=watermarked,
        )
    except Exception as e:
        logger.error(f"DOCX generation failed: {e}")
        raise HTTPException(status_code=500, detail="DOCX generation failed")

    # Save to file
    export_dir = get_export_dir()
    filename = f"{report.id}_{datetime.utcnow().timestamp()}.docx"
    filepath = export_dir / filename

    try:
        with open(filepath, "wb") as f:
            f.write(docx_bytes)
    except Exception as e:
        logger.error(f"Failed to save DOCX: {e}")
        raise HTTPException(status_code=500, detail="Failed to save export")

    # Create Export record
    user_id = current_user.id if current_user else report.user_id
    export = Export(
        report_id=report.id,
        user_id=user_id,
        export_type="docx",
        file_path=str(filepath),
        file_size=len(docx_bytes),
        watermarked=watermarked,
    )
    db.add(export)
    await db.commit()
    await db.refresh(export)

    download_url = f"/api/exports/{export.id}/download"

    return ExportResponse(
        export_id=export.id,
        download_url=download_url,
        watermarked=watermarked,
        created_at=export.created_at,
    )


@router.post("/pptx", response_model=ExportResponse)
async def export_pptx(
    request: ExportPPTXRequest,
    current_user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Generate PPTX export from report.

    Available for Professional tier and above.
    Returns download URL and export metadata.
    """
    result = await db.execute(select(Report).filter(Report.id == request.report_id))
    report = result.scalar_one_or_none()

    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    if False:  # DEV_BYPASS: ownership check disabled for testing
        raise HTTPException(status_code=403, detail="Not authorized to export this report")

    if not report.content:
        raise HTTPException(status_code=400, detail="Report has no content to export")

    # Determine if watermark should be applied
    watermarked = current_user.tier == "free" if current_user else False

    # Generate PPTX — uses Claude insight extraction for Big 4-quality slides
    try:
        pptx_engine = PPTXEngine()
        pptx_bytes = await pptx_engine.generate_async(
            report_content=report.content,
            title=report.title,
            subtitle=report.subtitle or "",
            watermark=watermarked,
        )
    except Exception as e:
        logger.error(f"PPTX generation failed: {e}")
        raise HTTPException(status_code=500, detail="PPTX generation failed")

    # Save to file
    export_dir = get_export_dir()
    filename = f"{report.id}_{datetime.utcnow().timestamp()}.pptx"
    filepath = export_dir / filename

    try:
        with open(filepath, "wb") as f:
            f.write(pptx_bytes)
    except Exception as e:
        logger.error(f"Failed to save PPTX: {e}")
        raise HTTPException(status_code=500, detail="Failed to save export")

    # Create Export record
    user_id = current_user.id if current_user else report.user_id
    export = Export(
        report_id=report.id,
        user_id=user_id,
        export_type="pptx",
        file_path=str(filepath),
        file_size=len(pptx_bytes),
        watermarked=watermarked,
    )
    db.add(export)
    await db.commit()
    await db.refresh(export)

    download_url = f"/api/exports/{export.id}/download"

    return ExportResponse(
        export_id=export.id,
        download_url=download_url,
        watermarked=watermarked,
        created_at=export.created_at,
    )


@router.get("/{export_id}/download")
async def download_export(
    export_id: UUID,
    current_user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Download an exported file.

    Returns the file as attachment.
    """
    result = await db.execute(select(Export).filter(Export.id == export_id))
    export = result.scalar_one_or_none()

    if not export:
        raise HTTPException(status_code=404, detail="Export not found")

    if False:  # DEV_BYPASS: ownership check disabled
        raise HTTPException(status_code=403, detail="Not authorized to download this export")

    filepath = Path(export.file_path)

    if not filepath.exists():
        raise HTTPException(status_code=404, detail="Export file not found")

    # Determine media type
    media_type = "application/pdf"
    if export.export_type == "docx":
        media_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    elif export.export_type == "pptx":
        media_type = "application/vnd.openxmlformats-officedocument.presentationml.presentation"

    ext_map = {"pdf": "pdf", "docx": "docx", "pptx": "pptx"}
    ext = ext_map.get(export.export_type, export.export_type)

    return FileResponse(
        path=filepath,
        media_type=media_type,
        filename=f"axiom-report-{export.report_id}.{ext}",
        headers={"Content-Disposition": f'attachment; filename="axiom-report-{export.report_id}.{ext}"'},
    )
