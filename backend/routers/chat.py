import uuid
import logging
from fastapi import APIRouter, Request, Depends, HTTPException
from models import (
    ChatRequest, ChatResponse, UrgencyLevel,
    ConsultationCreate, Language,
)
from services.llm_service import llm_service
from services.triage_service import triage_service
from services.tts_service import tts_service
from database import get_supabase
from middleware.auth import optional_auth
from middleware.rate_limit import limiter

router = APIRouter(prefix="/chat", tags=["Chat"])
logger = logging.getLogger(__name__)

DISCLAIMER = "⚕️ This AI does not replace professional medical advice. Always consult a qualified doctor."


@router.post("", response_model=ChatResponse)
@limiter.limit("30/minute")
async def chat(
    request: Request,
    body: ChatRequest,
    user: dict = Depends(optional_auth),
):
    """
    Main chat endpoint — sends message to local LLM via Ollama
    and returns structured response with urgency level.
    """
    # Auto-detect language if not specified
    language = body.language.value
    if body.language == Language.english:
        detected = await llm_service.detect_language(body.message)
        language = detected

    # Call LLM
    llm_result = await llm_service.chat(
        message=body.message,
        history=body.conversation_history or [],
        language=language,
    )

    response_text = llm_result["response"]
    urgency_str = llm_result.get("urgency_level", "low")

    # Map string to enum
    try:
        urgency = UrgencyLevel(urgency_str)
    except ValueError:
        urgency = UrgencyLevel.low

    # Keyword-based triage override (safety net)
    triage_urgency = triage_service.assess_urgency(body.message)
    if triage_urgency == UrgencyLevel.emergency:
        urgency = UrgencyLevel.emergency

    # Get urgency display info
    urgency_info = triage_service.get_urgency_display(urgency)
    home_remedies = triage_service.get_home_remedies(body.message, language)

    # Build suggested actions
    suggested_actions = []
    if urgency == UrgencyLevel.emergency:
        suggested_actions = ["Call 108 immediately", "Go to nearest ER", "Don't wait for appointment"]
    elif urgency == UrgencyLevel.medium:
        suggested_actions = ["Book an appointment", "Monitor symptoms", "Take prescribed medication"]
        if home_remedies:
            suggested_actions.extend(home_remedies)
    else:
        suggested_actions = home_remedies or ["Rest and stay hydrated", "Monitor symptoms for 24-48 hours"]

    # Generate consultation ID
    consultation_id = body.consultation_id or str(uuid.uuid4())

    # Save to Supabase if connected
    db = get_supabase()
    if db and body.patient_id:
        try:
            db.table("consultations").upsert({
                "id": consultation_id,
                "patient_id": body.patient_id,
                "symptoms": body.message,
                "ai_response": response_text,
                "urgency_level": urgency.value,
                "language": language,
            }).execute()
        except Exception as e:
            logger.warning(f"DB write failed (non-fatal): {e}")

    return ChatResponse(
        response=response_text,
        consultation_id=consultation_id,
        urgency_level=urgency,
        language_detected=language,
        suggested_actions=suggested_actions[:5],
        disclaimer=DISCLAIMER,
    )


@router.post("/tts")
async def text_to_speech(request: Request, text: str, language: str = "en"):
    """Convert AI response to speech audio (base64 MP3)."""
    @limiter.limit("20/minute")
    async def _inner(req: Request):
        audio_b64 = await tts_service.synthesize(text[:500], language)
        return {"audio_base64": audio_b64, "format": "mp3"}
    return await _inner(request)
