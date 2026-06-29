import logging
from fastapi import APIRouter, Depends, HTTPException
from typing import List
from models import DashboardStats, CaseSummary, UrgencyLevel
from database import get_supabase
from middleware.auth import require_doctor
from services.llm_service import llm_service

router = APIRouter(prefix="/doctor", tags=["Doctor Dashboard"])
logger = logging.getLogger(__name__)


@router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard_stats(user: dict = Depends(require_doctor)):
    """Main dashboard statistics for doctors."""
    db = get_supabase()
    if db:
        try:
            patients = db.table("patients").select("id", count="exact").execute()
            consultations = db.table("consultations").select("id", count="exact").execute()
            emergency = db.table("consultations").select("id", count="exact").eq("urgency_level", "emergency").execute()
            pending = db.table("appointments").select("id", count="exact").eq("status", "pending").execute()

            # Top symptoms (simple aggregation)
            all_symptoms = db.table("consultations").select("symptoms").limit(100).execute()
            symptom_words: dict = {}
            for row in (all_symptoms.data or []):
                for word in (row.get("symptoms", "") or "").lower().split():
                    if len(word) > 4:
                        symptom_words[word] = symptom_words.get(word, 0) + 1

            common = sorted(symptom_words.items(), key=lambda x: x[1], reverse=True)[:5]

            return DashboardStats(
                total_patients=patients.count or 0,
                total_consultations=consultations.count or 0,
                emergency_cases=emergency.count or 0,
                pending_appointments=pending.count or 0,
                common_symptoms=[{"symptom": k, "count": v} for k, v in common],
            )
        except Exception as e:
            logger.warning(f"Dashboard stats error: {e}")

    # Demo stats
    return DashboardStats(
        total_patients=42,
        total_consultations=128,
        emergency_cases=3,
        pending_appointments=12,
        common_symptoms=[
            {"symptom": "fever", "count": 28},
            {"symptom": "headache", "count": 21},
            {"symptom": "cough", "count": 18},
            {"symptom": "fatigue", "count": 15},
            {"symptom": "nausea", "count": 11},
        ],
    )


@router.get("/cases", response_model=List[dict])
async def get_cases(
    urgency: str = None,
    limit: int = 20,
    user: dict = Depends(require_doctor),
):
    """Get patient cases with optional urgency filter."""
    db = get_supabase()
    if db:
        try:
            query = db.table("consultations").select(
                "*, patients(name, age, gender, contact)"
            ).order("created_at", desc=True).limit(limit)

            if urgency:
                query = query.eq("urgency_level", urgency)

            res = query.execute()
            return res.data or []
        except Exception as e:
            logger.warning(f"Cases fetch error: {e}")

    # Demo cases
    import uuid
    from datetime import datetime, timedelta
    now = datetime.utcnow()
    return [
        {
            "id": str(uuid.uuid4()),
            "patient_id": "demo-001",
            "symptoms": "Severe chest pain radiating to left arm",
            "ai_response": "High risk cardiac event suspected...",
            "urgency_level": "emergency",
            "created_at": (now - timedelta(hours=1)).isoformat(),
            "patients": {"name": "Arjun Kumar", "age": 52, "gender": "male", "contact": "9876543210"},
        },
        {
            "id": str(uuid.uuid4()),
            "patient_id": "demo-002",
            "symptoms": "Fever for 3 days, body ache, headache",
            "ai_response": "Symptoms consistent with viral fever. Recommend rest and hydration.",
            "urgency_level": "medium",
            "created_at": (now - timedelta(hours=3)).isoformat(),
            "patients": {"name": "Priya Lakshmi", "age": 28, "gender": "female", "contact": "9123456780"},
        },
        {
            "id": str(uuid.uuid4()),
            "patient_id": "demo-003",
            "symptoms": "Mild cold, runny nose, slight cough",
            "ai_response": "Common cold symptoms. Home remedies suggested.",
            "urgency_level": "low",
            "created_at": (now - timedelta(hours=5)).isoformat(),
            "patients": {"name": "Karthik Selvam", "age": 35, "gender": "male", "contact": "9988776655"},
        },
    ]


@router.get("/cases/{consultation_id}/summary")
async def generate_case_summary(consultation_id: str, user: dict = Depends(require_doctor)):
    """Generate AI summary for a specific consultation."""
    db = get_supabase()
    if db:
        try:
            res = db.table("consultations").select(
                "*, patients(name, age, gender)"
            ).eq("id", consultation_id).single().execute()
            data = res.data
            symptoms = data.get("symptoms", "")
            summary = await llm_service.generate_summary(symptoms, data.get("ai_response", ""))
            # Update DB
            db.table("consultations").update({"ai_summary": summary}).eq("id", consultation_id).execute()
            return {"consultation_id": consultation_id, "summary": summary, "data": data}
        except Exception as e:
            logger.warning(f"Summary generation error: {e}")

    return {
        "consultation_id": consultation_id,
        "summary": "## Patient Summary\n**Chief Complaint:** Fever and body ache\n**Risk Level:** Medium\n**Recommendation:** Clinical evaluation advised within 24 hours.",
        "demo_mode": True,
    }


@router.get("/appointments")
async def get_doctor_appointments(user: dict = Depends(require_doctor)):
    """Get all appointments assigned to the logged-in doctor."""
    db = get_supabase()
    doctor_id = user.get("sub") or user.get("user_id")
    if db:
        try:
            query = db.table("appointments").select(
                "*, patients(name, age, gender, contact, email)"
            ).order("date", desc=False)
            if doctor_id:
                query = query.eq("doctor_id", doctor_id)
            res = query.execute()
            return res.data or []
        except Exception as e:
            logger.warning(f"Doctor appointments error: {e}")

    return []
