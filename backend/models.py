from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum


# ─── Enumerations ─────────────────────────────────────────────────────────────

class Gender(str, Enum):
    male = "male"
    female = "female"
    other = "other"


class UrgencyLevel(str, Enum):
    low = "low"           # 🟢 Safe — home remedy
    medium = "medium"     # 🟡 Needs doctor
    emergency = "emergency"  # 🔴 Emergency


class AppointmentStatus(str, Enum):
    pending = "pending"
    confirmed = "confirmed"
    cancelled = "cancelled"
    completed = "completed"


class Language(str, Enum):
    english = "en"
    tamil = "ta"


# ─── Auth ─────────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str


class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str = "patient"  # patient | doctor | admin


# ─── Patient ──────────────────────────────────────────────────────────────────

class PatientCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    age: int = Field(..., ge=0, le=150)
    gender: Gender
    contact: str = Field(..., min_length=10, max_length=15)
    email: Optional[EmailStr] = None
    medical_history: Optional[str] = None


class PatientResponse(PatientCreate):
    id: str
    created_at: datetime

    class Config:
        from_attributes = True


# ─── Chat ─────────────────────────────────────────────────────────────────────

class ChatMessage(BaseModel):
    role: str  # user | assistant
    content: str
    timestamp: Optional[datetime] = None


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    patient_id: Optional[str] = None
    consultation_id: Optional[str] = None
    language: Language = Language.english
    conversation_history: Optional[List[ChatMessage]] = []


class ChatResponse(BaseModel):
    response: str
    consultation_id: str
    urgency_level: UrgencyLevel
    language_detected: str
    suggested_actions: Optional[List[str]] = []
    disclaimer: str = "⚕️ This AI does not replace professional medical advice. Always consult a qualified doctor."


# ─── Consultation ─────────────────────────────────────────────────────────────

class ConsultationCreate(BaseModel):
    patient_id: str
    symptoms: str
    ai_response: str
    urgency_level: UrgencyLevel
    language: Optional[str] = "en"


class ConsultationResponse(ConsultationCreate):
    id: str
    created_at: datetime
    ai_summary: Optional[str] = None


# ─── Appointment ──────────────────────────────────────────────────────────────

class AppointmentCreate(BaseModel):
    patient_id: str
    doctor_id: Optional[str] = None
    consultation_id: Optional[str] = None
    date: datetime
    notes: Optional[str] = None


class AppointmentResponse(AppointmentCreate):
    id: str
    status: AppointmentStatus
    created_at: datetime


# ─── Prescription / OCR ───────────────────────────────────────────────────────

class PrescriptionResponse(BaseModel):
    id: str
    patient_id: Optional[str]
    extracted_text: str
    structured_data: dict
    created_at: datetime


# ─── Voice ────────────────────────────────────────────────────────────────────

class VoiceTranscribeResponse(BaseModel):
    text: str
    language: str
    confidence: Optional[float] = None


# ─── Doctor Dashboard ─────────────────────────────────────────────────────────

class CaseSummary(BaseModel):
    consultation_id: str
    patient_name: str
    patient_age: int
    patient_gender: str
    symptoms: str
    urgency_level: UrgencyLevel
    ai_summary: str
    created_at: datetime
    appointment_status: Optional[str] = None


class DashboardStats(BaseModel):
    total_patients: int
    total_consultations: int
    emergency_cases: int
    pending_appointments: int
    common_symptoms: List[dict]
