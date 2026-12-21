import os
from datetime import datetime, timedelta
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from backend.database import get_db
from backend.models import Report

router = APIRouter()

# Report links stop working after this many days (reports contain names and post text).
REPORT_TTL_DAYS = int(os.getenv("REPORT_TTL_DAYS", "30"))


def _check_fresh(report) -> None:
    if report.created_at and datetime.utcnow() - report.created_at > timedelta(days=REPORT_TTL_DAYS):
        raise HTTPException(status_code=410, detail="This report link has expired. Please run a new scan.")


@router.get("/report/{job_id}")
async def get_report(job_id: str, db: AsyncSession = Depends(get_db)):
    report = await db.get(Report, job_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")
    _check_fresh(report)
    if report.status != "done":
        raise HTTPException(status_code=202, detail=f"Report not ready yet. Status: {report.status}")
    data = dict(report.report_json or {})
    data.pop("email", None)  # never serve the email address
    return data


@router.get("/report/{job_id}/pdf")
async def download_pdf(job_id: str, db: AsyncSession = Depends(get_db)):
    report = await db.get(Report, job_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")
    _check_fresh(report)
    if report.status != "done":
        raise HTTPException(status_code=202, detail=f"Report not ready yet. Status: {report.status}")
    if (report.report_json or {}).get("report_state") == "incomplete":
        raise HTTPException(status_code=404, detail="No PDF: this scan was incomplete.")
    if not report.pdf_path or not Path(report.pdf_path).exists():
        # Files on the server disk disappear on redeploy. Rebuild the PDF from the saved report data.
        try:
            import asyncio
            from tools.generate_pdf import generate_pdf
            out_dir = Path(os.getenv("REPORTS_DIR", ".tmp/reports"))
            out_dir.mkdir(parents=True, exist_ok=True)
            pdf_path = str(out_dir / f"{job_id}.pdf")
            await asyncio.wait_for(
                asyncio.get_event_loop().run_in_executor(None, generate_pdf, dict(report.report_json or {}), pdf_path),
                timeout=60.0,
            )
            report.pdf_path = pdf_path
            await db.commit()
        except Exception as exc:
            print(f"[PDF] regenerate failed for {job_id}: {type(exc).__name__}", flush=True)
            raise HTTPException(status_code=404, detail="PDF file not found.")
    return FileResponse(
        report.pdf_path,
        media_type="application/pdf",
        filename=f"visa_screening_report_{job_id[:8]}.pdf",
    )
