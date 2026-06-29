import uuid
import os
import logging
import aiofiles
from fastapi import APIRouter, UploadFile, File, Form, Request, Depends, HTTPException
from fastapi.responses import JSONResponse
from pathlib import Path
from services.ocr_service import ocr_service
from services.voice_service import voice_service
from database import get_supabase
from middleware.auth import optional_auth
from middleware.rate_limit import limiter

router = APIRouter(prefix="/upload", tags=["Upload"])
logger = logging.getLogger(__name__)

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/bmp", "image/tiff"}
ALLOWED_AUDIO_TYPES = {"audio/wav", "audio/mpeg", "audio/ogg", "audio/webm", "audio/mp4"}
MAX_FILE_SIZE_MB = 10


@router.post("/image")
@limiter.limit("10/minute")
async def upload_image(
    request: Request,
    file: UploadFile = File(...),
    patient_id: str = Form(None),
    user: dict = Depends(optional_auth),
):
    """
    Upload a medical image (prescription, report, tablet photo).
    Runs OCR and returns extracted structured data.
    """
    # Validate file type
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(400, f"Unsupported file type: {file.content_type}")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE_MB * 1024 * 1024:
        raise HTTPException(413, f"File too large. Max {MAX_FILE_SIZE_MB}MB allowed.")

    # Save file
    file_id = str(uuid.uuid4())
    ext = Path(file.filename or "image.jpg").suffix or ".jpg"
    save_path = UPLOAD_DIR / f"{file_id}{ext}"

    async with aiofiles.open(save_path, "wb") as f:
        await f.write(content)

    # Run OCR
    result = ocr_service.process_image(str(save_path))

    # Save to Supabase
    prescription_id = str(uuid.uuid4())
    db = get_supabase()
    if db and result.get("extracted_text"):
        try:
            db.table("prescriptions").insert({
                "id": prescription_id,
                "patient_id": patient_id,
                "extracted_text": result["extracted_text"],
                "structured_data": result["structured_data"],
                "file_path": str(save_path),
            }).execute()
        except Exception as e:
            logger.warning(f"Prescription DB save failed: {e}")

    return {
        "prescription_id": prescription_id,
        "filename": file.filename,
        "extracted_text": result.get("extracted_text", ""),
        "structured_data": result.get("structured_data", {}),
        "error": result.get("error"),
    }


@router.post("/voice")
@limiter.limit("20/minute")
async def upload_voice(
    request: Request,
    file: UploadFile = File(...),
    language: str = Form("en"),
):
    """
    Upload a voice recording for speech-to-text transcription.
    Supports Tamil and English.
    """
    if file.content_type not in ALLOWED_AUDIO_TYPES:
        raise HTTPException(400, f"Unsupported audio type: {file.content_type}")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE_MB * 1024 * 1024:
        raise HTTPException(413, "Audio file too large.")

    result = await voice_service.transcribe_bytes(
        audio_bytes=content,
        filename=file.filename or "audio.wav",
    )

    return {
        "text": result.get("text", ""),
        "language": result.get("language", "en"),
        "error": result.get("error"),
    }
