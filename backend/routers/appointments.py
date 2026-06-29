import uuid
import logging
from fastapi import APIRouter, Request, Depends, HTTPException
from typing import List, Optional
from datetime import datetime
from models import AppointmentCreate, AppointmentResponse, AppointmentStatus
from database import get_supabase
from middleware.auth import get_current_user, optional_auth
from middleware.rate_limit import limiter
from services.email_service import email_service

router = APIRouter(prefix="/appointments", tags=["Appointments"])
logger = logging.getLogger(__name__)

# Demo in-memory store when Supabase not connected
_demo_appointments: List[dict] = []


@router.post("", response_model=AppointmentResponse)
@limiter.limit("10/minute")
async def book_appointment(
    request: Request,
    body: AppointmentCreate,
    user: dict = Depends(optional_auth),
):
    """Book a new appointment after AI consultation."""
    appointment_id = str(uuid.uuid4())
    now = datetime.utcnow()

    appointment = {
        "id": appointment_id,
        "patient_id": body.patient_id,
        "doctor_id": body.doctor_id,
        "consultation_id": body.consultation_id,
        "date": body.date.isoformat(),
        "status": AppointmentStatus.pending.value,
        "notes": body.notes,
        "created_at": now.isoformat(),
    }

    db = get_supabase()
    if db:
        try:
            db.table("appointments").insert(appointment).execute()
        except Exception as e:
            logger.warning(f"Appointment DB save failed: {e}")
            _demo_appointments.append(appointment)
    else:
        _demo_appointments.append(appointment)

    # Send confirmation email (non-blocking)
    try:
        patient_data = None
        if db and body.patient_id:
            res = db.table("patients").select("*").eq("id", body.patient_id).single().execute()
            patient_data = res.data

        if patient_data and patient_data.get("email"):
            await email_service.send_appointment_confirmation(
                to_email=patient_data["email"],
                patient_name=patient_data["name"],
                appointment_date=body.date,
                appointment_id=appointment_id,
            )
    except Exception as e:
        logger.warning(f"Email notification failed (non-fatal): {e}")

    return {
        **appointment,
        "date": body.date,
        "status": AppointmentStatus.pending,
        "created_at": now,
    }


@router.get("", response_model=List[dict])
async def list_appointments(
    patient_id: Optional[str] = None,
    user: dict = Depends(optional_auth),
):
    """List appointments (filter by patient_id)."""
    db = get_supabase()
    if db:
        try:
            query = db.table("appointments").select("*, patients(*)")
            if patient_id:
                query = query.eq("patient_id", patient_id)
            res = query.order("date", desc=True).execute()
            return res.data
        except Exception as e:
            logger.warning(f"Appointment list DB error: {e}")

    # Demo fallback
    if patient_id:
        return [a for a in _demo_appointments if a.get("patient_id") == patient_id]
    return _demo_appointments


@router.patch("/{appointment_id}/status")
async def update_appointment_status(
    appointment_id: str,
    status: AppointmentStatus,
    user: dict = Depends(get_current_user),
):
    """Update appointment status (doctor/admin only in production)."""
    db = get_supabase()
    if db:
        try:
            db.table("appointments").update({"status": status.value}).eq("id", appointment_id).execute()
        except Exception as e:
            raise HTTPException(500, f"Update failed: {e}")
    else:
        for a in _demo_appointments:
            if a["id"] == appointment_id:
                a["status"] = status.value

    return {"id": appointment_id, "status": status}


@router.get("/slots")
async def get_available_slots(date: str):
    """Return available appointment slots for a given date."""
    # Demo slots — in production, query doctor availability
    slots = [
        "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM",
        "11:00 AM", "11:30 AM", "02:00 PM", "02:30 PM",
        "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM",
    ]
    return {"date": date, "available_slots": slots}
