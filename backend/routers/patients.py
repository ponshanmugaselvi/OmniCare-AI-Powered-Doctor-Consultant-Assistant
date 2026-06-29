import uuid
import logging
from fastapi import APIRouter, Request, Depends, HTTPException
from typing import List, Optional
from datetime import datetime
from models import PatientCreate, PatientResponse
from database import get_supabase
from middleware.auth import optional_auth
from middleware.rate_limit import limiter

router = APIRouter(prefix="/patients", tags=["Patients"])
logger = logging.getLogger(__name__)

_demo_patients: List[dict] = []


@router.post("", response_model=dict)
@limiter.limit("10/minute")
async def create_patient(
    request: Request,
    body: PatientCreate,
    user: dict = Depends(optional_auth),
):
    """Create/register a new patient."""
    patient_id = str(uuid.uuid4())
    now = datetime.utcnow().isoformat()
    patient = {
        "id": patient_id,
        "name": body.name,
        "age": body.age,
        "gender": body.gender.value,
        "contact": body.contact,
        "email": body.email,
        "medical_history": body.medical_history,
        "created_at": now,
    }

    db = get_supabase()
    if db:
        try:
            db.table("patients").insert(patient).execute()
        except Exception as e:
            logger.warning(f"Patient DB save failed: {e}")
            _demo_patients.append(patient)
    else:
        _demo_patients.append(patient)

    return patient


@router.get("/{patient_id}", response_model=dict)
async def get_patient(patient_id: str, user: dict = Depends(optional_auth)):
    """Get patient by ID."""
    db = get_supabase()
    if db:
        try:
            res = db.table("patients").select("*").eq("id", patient_id).single().execute()
            return res.data
        except Exception:
            pass

    for p in _demo_patients:
        if p["id"] == patient_id:
            return p

    raise HTTPException(404, "Patient not found")


@router.get("/{patient_id}/history")
async def get_patient_history(patient_id: str, user: dict = Depends(optional_auth)):
    """Get full patient medical history including consultations and appointments."""
    db = get_supabase()
    if db:
        try:
            patient = db.table("patients").select("*").eq("id", patient_id).single().execute().data
            consultations = db.table("consultations").select("*").eq("patient_id", patient_id).order("created_at", desc=True).execute().data
            appointments = db.table("appointments").select("*").eq("patient_id", patient_id).order("date", desc=True).execute().data
            prescriptions = db.table("prescriptions").select("*").eq("patient_id", patient_id).execute().data
            return {
                "patient": patient,
                "consultations": consultations,
                "appointments": appointments,
                "prescriptions": prescriptions,
            }
        except Exception as e:
            logger.warning(f"History fetch failed: {e}")

    return {
        "patient": None,
        "consultations": [],
        "appointments": [],
        "prescriptions": [],
        "demo_mode": True,
    }
