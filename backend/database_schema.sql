-- ================================================================
-- OmniCare Database Schema — Supabase / PostgreSQL
-- Run this in your Supabase SQL Editor
-- ================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── PATIENTS ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS patients (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name        TEXT NOT NULL,
    age         INTEGER NOT NULL CHECK (age >= 0 AND age <= 150),
    gender      TEXT NOT NULL CHECK (gender IN ('male', 'female', 'other')),
    contact     TEXT NOT NULL,
    email       TEXT,
    medical_history TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── DOCTORS ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS doctors (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name        TEXT NOT NULL,
    specialization TEXT,
    email       TEXT UNIQUE,
    contact     TEXT,
    available   BOOLEAN DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── CONSULTATIONS ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS consultations (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id      UUID REFERENCES patients(id) ON DELETE SET NULL,
    symptoms        TEXT NOT NULL,
    ai_response     TEXT,
    ai_summary      TEXT,
    urgency_level   TEXT NOT NULL DEFAULT 'low'
                    CHECK (urgency_level IN ('low', 'medium', 'emergency')),
    language        TEXT DEFAULT 'en',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── APPOINTMENTS ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS appointments (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id      UUID REFERENCES patients(id) ON DELETE CASCADE,
    doctor_id       UUID REFERENCES doctors(id) ON DELETE SET NULL,
    consultation_id UUID REFERENCES consultations(id) ON DELETE SET NULL,
    date            TIMESTAMPTZ NOT NULL,
    status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed')),
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── PRESCRIPTIONS (OCR) ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS prescriptions (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    patient_id      UUID REFERENCES patients(id) ON DELETE SET NULL,
    extracted_text  TEXT NOT NULL,
    structured_data JSONB,
    file_path       TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── INDEXES ──────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_consultations_patient ON consultations(patient_id);
CREATE INDEX IF NOT EXISTS idx_consultations_urgency ON consultations(urgency_level);
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_id);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor ON appointments(doctor_id);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);
CREATE INDEX IF NOT EXISTS idx_prescriptions_patient ON prescriptions(patient_id);

-- ─── ROW LEVEL SECURITY ───────────────────────────────────────────────────────
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;

-- Allow authenticated service role full access (backend uses service key)
CREATE POLICY "Service role full access - patients"
  ON patients FOR ALL USING (true);

CREATE POLICY "Service role full access - consultations"
  ON consultations FOR ALL USING (true);

CREATE POLICY "Service role full access - appointments"
  ON appointments FOR ALL USING (true);

CREATE POLICY "Service role full access - prescriptions"
  ON prescriptions FOR ALL USING (true);

-- ─── SEED DEMO DOCTOR ─────────────────────────────────────────────────────────
INSERT INTO doctors (name, specialization, email, contact) VALUES
  ('Dr. Anand Kumar', 'General Physician', 'doctor@omnicare.health', '+91-9876543210'),
  ('Dr. Meena Sundaram', 'Cardiology', 'cardiologist@omnicare.health', '+91-9876543211'),
  ('Dr. Priya Rajan', 'Pediatrics', 'pediatrics@omnicare.health', '+91-9876543212')
ON CONFLICT (email) DO NOTHING;
