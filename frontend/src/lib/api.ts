import axios from 'axios';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export const api = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' },
});

// Inject JWT token on every request
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('omnicare_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('omnicare_token');
        localStorage.removeItem('omnicare_user');
      }
    }
    return Promise.reject(err);
  }
);

// ─── API helpers ──────────────────────────────────────────────────────────────

export const chatAPI = {
  send: (body: {
    message: string;
    patient_id?: string;
    consultation_id?: string;
    language?: string;
    conversation_history?: Array<{ role: string; content: string }>;
  }) => api.post('/chat', body),

  tts: (text: string, language = 'en') =>
    api.post('/chat/tts', null, { params: { text, language } }),
};

export const uploadAPI = {
  image: (file: File, patientId?: string) => {
    const form = new FormData();
    form.append('file', file);
    if (patientId) form.append('patient_id', patientId);
    return api.post('/upload/image', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  voice: (file: Blob | File, language = 'en') => {
    const form = new FormData();
    form.append('file', file, 'recording.webm');
    form.append('language', language);
    return api.post('/upload/voice', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export const patientAPI = {
  create: (data: {
    name: string;
    age: number;
    gender: string;
    contact: string;
    email?: string;
    medical_history?: string;
  }) => api.post('/patients', data),
  get: (id: string) => api.get(`/patients/${id}`),
  history: (id: string) => api.get(`/patients/${id}/history`),
};

export const appointmentAPI = {
  book: (data: {
    patient_id: string;
    date: string;
    notes?: string;
    consultation_id?: string;
  }) => api.post('/appointments', data),
  list: (patientId?: string) =>
    api.get('/appointments', { params: patientId ? { patient_id: patientId } : {} }),
  slots: (date: string) => api.get('/appointments/slots', { params: { date } }),
  updateStatus: (id: string, status: string) =>
    api.patch(`/appointments/${id}/status`, null, { params: { status } }),
};

export const doctorAPI = {
  dashboard: () => api.get('/doctor/dashboard'),
  cases: (urgency?: string) =>
    api.get('/doctor/cases', { params: urgency ? { urgency } : {} }),
  summary: (consultationId: string) =>
    api.get(`/doctor/cases/${consultationId}/summary`),
  appointments: () => api.get('/doctor/appointments'),
};

export const authAPI = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  me: () => api.get('/auth/me'),
};
