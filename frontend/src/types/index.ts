// ─── Core types ───────────────────────────────────────────────────────────────

export type UrgencyLevel = 'low' | 'medium' | 'emergency';
export type Language = 'en' | 'ta';
export type Gender = 'male' | 'female' | 'other';
export type AppointmentStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed';

export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  contact: string;
  email?: string;
  medical_history?: string;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  urgency?: UrgencyLevel;
  suggestedActions?: string[];
}

export interface Consultation {
  id: string;
  patient_id: string;
  symptoms: string;
  ai_response: string;
  ai_summary?: string;
  urgency_level: UrgencyLevel;
  language: string;
  created_at: string;
  patients?: Partial<Patient>;
}

export interface Appointment {
  id: string;
  patient_id: string;
  doctor_id?: string;
  consultation_id?: string;
  date: string;
  status: AppointmentStatus;
  notes?: string;
  created_at: string;
  patients?: Partial<Patient>;
}

export interface Prescription {
  id: string;
  patient_id?: string;
  extracted_text: string;
  structured_data: {
    medicines: string[];
    dosages: string[];
    frequencies: string[];
    dates: string[];
    doctor_name?: string;
    patient_name?: string;
  };
  created_at: string;
}

export interface DashboardStats {
  total_patients: number;
  total_consultations: number;
  emergency_cases: number;
  pending_appointments: number;
  common_symptoms: { symptom: string; count: number }[];
}

export interface AuthUser {
  sub: string;
  role: string;
  name: string;
  exp: number;
}

// ─── API Response wrappers ────────────────────────────────────────────────────

export interface ChatResponse {
  response: string;
  consultation_id: string;
  urgency_level: UrgencyLevel;
  language_detected: Language;
  suggested_actions: string[];
  disclaimer: string;
}

export interface OCRResult {
  prescription_id: string;
  filename: string;
  extracted_text: string;
  structured_data: Prescription['structured_data'];
  error?: string;
}

export interface VoiceResult {
  text: string;
  language: Language;
  error?: string;
}

// ─── UI state types ───────────────────────────────────────────────────────────

export interface TriageInfo {
  emoji: string;
  label: string;
  color: string;
  message: string;
  action: string;
}

export const URGENCY_CONFIG: Record<UrgencyLevel, TriageInfo> = {
  low: { emoji: '🟢', label: 'Low Risk', color: '#22c55e', message: 'Home care recommended', action: 'home_care' },
  medium: { emoji: '🟡', label: 'See a Doctor', color: '#f59e0b', message: 'Book appointment soon', action: 'book_appointment' },
  emergency: { emoji: '🔴', label: 'EMERGENCY', color: '#ef4444', message: 'Call 108 NOW', action: 'emergency' },
};
