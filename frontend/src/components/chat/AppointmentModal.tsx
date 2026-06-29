'use client';
import { useState, useEffect } from 'react';
import { appointmentAPI } from '@/lib/api';
import toast from 'react-hot-toast';
import styles from './Modal.module.css';
import apptStyles from './AppointmentModal.module.css';

interface Props {
  patientId: string | null;
  consultationId: string | null;
  urgency: string;
  onClose: () => void;
}

const URGENCY_INFO = {
  low: { emoji: '🟢', label: 'Low Priority', color: '#22c55e' },
  medium: { emoji: '🟡', label: 'Needs Doctor', color: '#f59e0b' },
  emergency: { emoji: '🔴', label: 'EMERGENCY', color: '#ef4444' },
};

export default function AppointmentModal({ patientId, consultationId, urgency, onClose }: Props) {
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('');
  const [notes, setNotes] = useState('');
  const [slots, setSlots] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [booked, setBooked] = useState(false);

  const urg = URGENCY_INFO[urgency as keyof typeof URGENCY_INFO] || URGENCY_INFO.medium;

  // Get today as minimum date
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (date) {
      appointmentAPI.slots(date)
        .then(r => setSlots(r.data.available_slots || []))
        .catch(() => setSlots(['09:00 AM', '10:00 AM', '11:00 AM', '02:00 PM', '03:00 PM']));
    }
  }, [date]);

  const handleBook = async () => {
    if (!date || !slot) {
      toast.error('Please select a date and time slot.');
      return;
    }

    if (!patientId) {
      toast.error('Please fill in your patient profile first.');
      return;
    }

    setLoading(true);
    try {
      const dateTime = new Date(`${date} ${slot}`).toISOString();
      await appointmentAPI.book({
        patient_id: patientId,
        date: dateTime,
        notes,
        consultation_id: consultationId || undefined,
      });
      toast.success('Appointment booked! Check your email for confirmation.');
      setBooked(true);
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Booking failed. Try again.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`${styles.modal} animate-fade-in`}>
        <div className={styles.modalHeader}>
          <div className={styles.modalIcon}>📅</div>
          <div>
            <h3 className={styles.modalTitle}>Book Appointment</h3>
            <p className={styles.modalSub}>Schedule a consultation with a doctor</p>
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>✕</button>
        </div>

        {/* Urgency banner */}
        <div className={apptStyles.urgencyBanner} style={{ borderColor: urg.color, background: `${urg.color}12` }}>
          <span>{urg.emoji}</span>
          <span style={{ color: urg.color, fontWeight: 600 }}>{urg.label}</span>
          {urgency === 'emergency' && (
            <span style={{ color: '#f87171' }}>— Please go to the ER or call 108 now!</span>
          )}
        </div>

        {booked ? (
          <div className={apptStyles.successState}>
            <div className={apptStyles.successIcon}>✅</div>
            <h3>Appointment Confirmed!</h3>
            <p>Check your email for confirmation details.</p>
            <button className="btn btn-primary" onClick={onClose}>Done</button>
          </div>
        ) : (
          <div className={styles.form}>
            <div className={styles.formGroup}>
              <label className={styles.label}>Select Date</label>
              <input
                className="input"
                type="date"
                min={today}
                value={date}
                onChange={e => { setDate(e.target.value); setSlot(''); }}
              />
            </div>

            {slots.length > 0 && (
              <div className={styles.formGroup}>
                <label className={styles.label}>Available Slots</label>
                <div className={apptStyles.slotsGrid}>
                  {slots.map(s => (
                    <button
                      key={s}
                      className={`${apptStyles.slotBtn} ${slot === s ? apptStyles.slotSelected : ''}`}
                      onClick={() => setSlot(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className={styles.formGroup}>
              <label className={styles.label}>Notes for Doctor (optional)</label>
              <textarea
                className="input"
                rows={3}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Any specific concerns or information for the doctor..."
                style={{ resize: 'vertical' }}
              />
            </div>

            <div className={styles.formActions}>
              <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={handleBook}
                disabled={loading || !date || !slot}
              >
                {loading ? '⟳ Booking...' : '📅 Confirm Booking'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
