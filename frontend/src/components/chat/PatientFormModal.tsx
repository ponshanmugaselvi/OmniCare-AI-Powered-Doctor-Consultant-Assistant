'use client';
import { useState } from 'react';
import { patientAPI } from '@/lib/api';
import toast from 'react-hot-toast';
import styles from './Modal.module.css';

interface Props {
  onClose: () => void;
  onSaved: (patientId: string) => void;
}

export default function PatientFormModal({ onClose, onSaved }: Props) {
  const [form, setForm] = useState({
    name: '', age: '', gender: 'male', contact: '', email: '', medical_history: '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.age || !form.contact) {
      toast.error('Name, age, and contact are required.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await patientAPI.create({
        ...form,
        age: parseInt(form.age),
      });
      toast.success('Patient profile saved!');
      onSaved(data.id);
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Failed to save. Check backend connection.';
      toast.error(msg);
      // Offline fallback — generate temp ID
      onSaved(`local_${Date.now()}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`${styles.modal} animate-fade-in`}>
        <div className={styles.modalHeader}>
          <div className={styles.modalIcon}>👤</div>
          <div>
            <h3 className={styles.modalTitle}>Patient Profile</h3>
            <p className={styles.modalSub}>Help the AI personalize your consultation</p>
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label className={styles.label}>Full Name *</label>
              <input
                className="input"
                value={form.name}
                onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Arjun Kumar"
                required
              />
            </div>
            <div className={styles.formGroup} style={{ flex: '0 0 100px' }}>
              <label className={styles.label}>Age *</label>
              <input
                className="input"
                type="number"
                min="0" max="150"
                value={form.age}
                onChange={e => setForm(p => ({ ...p, age: e.target.value }))}
                placeholder="28"
                required
              />
            </div>
          </div>

          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label className={styles.label}>Gender *</label>
              <select
                className="input"
                value={form.gender}
                onChange={e => setForm(p => ({ ...p, gender: e.target.value }))}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label}>Contact *</label>
              <input
                className="input"
                value={form.contact}
                onChange={e => setForm(p => ({ ...p, contact: e.target.value }))}
                placeholder="+91-9876543210"
                required
              />
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Email <span style={{ color: 'var(--text-muted)' }}>(for appointment confirmation)</span></label>
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
              placeholder="you@email.com"
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Medical History / Chronic Conditions</label>
            <textarea
              className="input"
              rows={3}
              value={form.medical_history}
              onChange={e => setForm(p => ({ ...p, medical_history: e.target.value }))}
              placeholder="e.g. Diabetes, Hypertension, Asthma..."
              style={{ resize: 'vertical' }}
            />
          </div>

          <div className={styles.formActions}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Skip for now
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? '⟳ Saving...' : '✓ Save & Continue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
