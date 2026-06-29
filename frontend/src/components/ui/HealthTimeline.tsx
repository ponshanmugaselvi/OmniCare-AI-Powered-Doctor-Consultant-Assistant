'use client';
import { useState, useEffect } from 'react';
import { patientAPI } from '@/lib/api';
import type { Consultation, Appointment, Prescription } from '@/types';

interface HealthTimeline {
  consultations: Consultation[];
  appointments: Appointment[];
  prescriptions: Prescription[];
  loading: boolean;
  error: string | null;
}

export default function HealthTimeline({ patientId }: { patientId: string }) {
  const [data, setData] = useState<HealthTimeline>({
    consultations: [], appointments: [], prescriptions: [],
    loading: true, error: null,
  });

  useEffect(() => {
    if (!patientId) return;
    patientAPI.history(patientId)
      .then(res => {
        const d = res.data;
        setData({
          consultations: d.consultations || [],
          appointments: d.appointments || [],
          prescriptions: d.prescriptions || [],
          loading: false,
          error: null,
        });
      })
      .catch(() => setData(p => ({ ...p, loading: false, error: 'Could not load history' })));
  }, [patientId]);

  if (data.loading) return <div style={{ padding: 20, color: 'var(--text-muted)' }}>Loading history...</div>;
  if (data.error) return <div style={{ padding: 20, color: 'var(--accent-red)' }}>{data.error}</div>;

  const allEvents = [
    ...data.consultations.map(c => ({ type: 'consultation' as const, date: c.created_at, data: c })),
    ...data.appointments.map(a => ({ type: 'appointment' as const, date: a.date, data: a })),
    ...data.prescriptions.map(p => ({ type: 'prescription' as const, date: p.created_at, data: p })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  if (allEvents.length === 0) {
    return <div style={{ padding: 24, color: 'var(--text-muted)', textAlign: 'center' }}>No health history yet.</div>;
  }

  return (
    <div style={{ padding: '0 4px' }}>
      <div style={{ position: 'relative' }}>
        {/* Timeline line */}
        <div style={{
          position: 'absolute', left: 20, top: 0, bottom: 0,
          width: 2, background: 'var(--border)'
        }} />

        {allEvents.map((event, i) => (
          <div key={i} style={{ display: 'flex', gap: 16, marginBottom: 20, position: 'relative' }}>
            {/* Dot */}
            <div style={{
              width: 40, height: 40, borderRadius: '50%', flexShrink: 0,
              background: event.type === 'consultation'
                ? `rgba(${ (event.data as Consultation).urgency_level === 'emergency' ? '239,68,68' : (event.data as Consultation).urgency_level === 'medium' ? '245,158,11' : '34,197,94' }, 0.15)`
                : event.type === 'appointment' ? 'rgba(56,189,248,0.15)' : 'rgba(168,85,247,0.15)',
              border: `2px solid ${
                event.type === 'consultation'
                  ? (event.data as Consultation).urgency_level === 'emergency' ? '#ef4444' : (event.data as Consultation).urgency_level === 'medium' ? '#f59e0b' : '#22c55e'
                  : event.type === 'appointment' ? '#38bdf8' : '#a855f7'
              }`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1rem', zIndex: 1,
            }}>
              {event.type === 'consultation' ? '💬' : event.type === 'appointment' ? '📅' : '📄'}
            </div>

            {/* Content */}
            <div style={{
              flex: 1, background: 'var(--bg-card)', border: '1px solid var(--border)',
              borderRadius: 12, padding: '12px 16px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ fontWeight: 600, fontSize: '0.85rem', textTransform: 'capitalize' }}>
                  {event.type}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {new Date(event.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                </div>
              </div>

              {event.type === 'consultation' && (
                <div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
                    {(event.data as Consultation).symptoms?.slice(0, 100)}...
                  </p>
                  <span className={`badge badge-${(event.data as Consultation).urgency_level}`} style={{ marginTop: 6 }}>
                    {(event.data as Consultation).urgency_level}
                  </span>
                </div>
              )}

              {event.type === 'appointment' && (
                <div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
                    {(event.data as Appointment).notes || 'No notes'}
                  </p>
                  <span className={`badge badge-${(event.data as Appointment).status === 'confirmed' ? 'low' : 'medium'}`} style={{ marginTop: 6 }}>
                    {(event.data as Appointment).status}
                  </span>
                </div>
              )}

              {event.type === 'prescription' && (
                <div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
                    {(event.data as Prescription).structured_data?.medicines?.slice(0, 3).join(', ') || 'No medicines extracted'}
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
