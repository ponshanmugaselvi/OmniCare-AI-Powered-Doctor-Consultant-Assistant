'use client';
import { useState, useEffect } from 'react';
import { doctorAPI, authAPI } from '@/lib/api';
import toast from 'react-hot-toast';
import Link from 'next/link';
import styles from './doctor.module.css';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid,
} from 'recharts';

interface Stats {
  total_patients: number;
  total_consultations: number;
  emergency_cases: number;
  pending_appointments: number;
  common_symptoms: { symptom: string; count: number }[];
}

interface Case {
  id: string;
  patient_id: string;
  symptoms: string;
  urgency_level: string;
  created_at: string;
  patients?: { name: string; age: number; gender: string; contact: string };
}

const URGENCY_COLORS = { low: '#22c55e', medium: '#f59e0b', emergency: '#ef4444' };
const PIE_COLORS = ['#22c55e', '#f59e0b', '#ef4444'];

const TREND_DATA = [
  { day: 'Mon', consultations: 12, emergency: 1 },
  { day: 'Tue', consultations: 19, emergency: 2 },
  { day: 'Wed', consultations: 15, emergency: 0 },
  { day: 'Thu', consultations: 24, emergency: 3 },
  { day: 'Fri', consultations: 28, emergency: 2 },
  { day: 'Sat', consultations: 18, emergency: 1 },
  { day: 'Sun', consultations: 9, emergency: 0 },
];

export default function DoctorDashboard() {
  const [authed, setAuthed] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [cases, setCases] = useState<Case[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'cases' | 'appointments'>('overview');
  const [urgencyFilter, setUrgencyFilter] = useState<string>('all');
  const [selectedCase, setSelectedCase] = useState<Case | null>(null);
  const [caseSummary, setCaseSummary] = useState('');
  const [summaryLoading, setSummaryLoading] = useState(false);

  // Check existing session
  useEffect(() => {
    const token = localStorage.getItem('omnicare_token');
    if (token) {
      authAPI.me().then(() => { setAuthed(true); fetchData(); }).catch(() => {
        localStorage.removeItem('omnicare_token');
      });
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    try {
      const { data } = await authAPI.login(email, password);
      localStorage.setItem('omnicare_token', data.access_token);
      if (!['doctor', 'admin'].includes(data.role)) {
        toast.error('This portal is for doctors/admins only.');
        localStorage.removeItem('omnicare_token');
        return;
      }
      toast.success('Welcome back, Doctor!');
      setAuthed(true);
      fetchData();
    } catch {
      toast.error('Invalid credentials. Try doctor@omnicare.health / doctor123');
    } finally {
      setLoginLoading(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [statsRes, casesRes, apptRes] = await Promise.allSettled([
        doctorAPI.dashboard(),
        doctorAPI.cases(),
        doctorAPI.appointments(),
      ]);
      if (statsRes.status === 'fulfilled') setStats(statsRes.value.data);
      if (casesRes.status === 'fulfilled') setCases(casesRes.value.data);
      if (apptRes.status === 'fulfilled') setAppointments(apptRes.value.data);
    } catch (e) {
      toast.error('Could not load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  const fetchSummary = async (c: Case) => {
    setSelectedCase(c);
    setSummaryLoading(true);
    try {
      const { data } = await doctorAPI.summary(c.id);
      setCaseSummary(data.summary);
    } catch {
      setCaseSummary('## Patient Summary\n**Chief Complaint:** ' + c.symptoms + '\n**Risk Level:** ' + c.urgency_level);
    } finally {
      setSummaryLoading(false);
    }
  };

  const filteredCases = urgencyFilter === 'all' ? cases : cases.filter(c => c.urgency_level === urgencyFilter);

  const pieData = [
    { name: 'Low', value: cases.filter(c => c.urgency_level === 'low').length },
    { name: 'Medium', value: cases.filter(c => c.urgency_level === 'medium').length },
    { name: 'Emergency', value: cases.filter(c => c.urgency_level === 'emergency').length },
  ];

  if (!authed) {
    return (
      <div className={styles.loginPage}>
        <div className={styles.loginBg}>
          <div className={`${styles.loginOrb} ${styles.orb1}`} />
          <div className={`${styles.loginOrb} ${styles.orb2}`} />
        </div>
        <div className={`${styles.loginCard} animate-fade-in`}>
          <div className={styles.loginHeader}>
            <div className={styles.loginIcon}>🏥</div>
            <h1>Doctor Portal</h1>
            <p>Sign in to access your dashboard</p>
          </div>
          <form onSubmit={handleLogin} className={styles.loginForm}>
            <div className={styles.loginField}>
              <label>Email</label>
              <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="doctor@omnicare.health" required />
            </div>
            <div className={styles.loginField}>
              <label>Password</label>
              <input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)}
                placeholder="••••••••" required />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loginLoading}>
              {loginLoading ? '⟳ Signing in...' : '🔐 Sign In'}
            </button>
          </form>
          <div className={styles.demoHint}>
            <strong>Demo credentials:</strong><br />
            doctor@omnicare.health / doctor123
          </div>
          <Link href="/chat" className={styles.backLink}>← Back to Patient Chat</Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.dashboard}>
      {/* Sidebar */}
      <aside className={styles.dashSidebar}>
        <div className={styles.dashLogo}>
          <span>⚕️</span>
          <span>OmniCare</span>
        </div>
        <nav className={styles.dashNav}>
          {[
            { key: 'overview', icon: '📊', label: 'Overview' },
            { key: 'cases', icon: '🩺', label: 'Patient Cases' },
            { key: 'appointments', icon: '📅', label: 'Appointments' },
          ].map(item => (
            <button
              key={item.key}
              className={`${styles.navBtn} ${activeTab === item.key ? styles.navBtnActive : ''}`}
              onClick={() => setActiveTab(item.key as any)}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className={styles.dashSidebarFooter}>
          <Link href="/chat" className="btn btn-secondary btn-sm" style={{ width: '100%' }}>
            💬 Patient Chat
          </Link>
          <button
            className="btn btn-ghost btn-sm"
            style={{ width: '100%', marginTop: 8 }}
            onClick={() => { localStorage.removeItem('omnicare_token'); setAuthed(false); }}
          >
            🚪 Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className={styles.dashMain}>
        <header className={styles.dashHeader}>
          <div>
            <h2 className={styles.dashTitle}>
              {activeTab === 'overview' ? '📊 Dashboard Overview' :
               activeTab === 'cases' ? '🩺 Patient Cases' : '📅 Appointments'}
            </h2>
            <p className={styles.dashSubtitle}>
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={fetchData} disabled={loading}>
            {loading ? '⟳' : '🔄'} Refresh
          </button>
        </header>

        {/* ─── OVERVIEW TAB ─────────────────────────────────────────────────── */}
        {activeTab === 'overview' && (
          <div className={styles.overviewContent}>
            {/* Stat cards */}
            <div className={styles.statsGrid}>
              <StatCard icon="👥" label="Total Patients" value={stats?.total_patients ?? '—'} color="#38BDF8" />
              <StatCard icon="💬" label="Consultations" value={stats?.total_consultations ?? '—'} color="#A855F7" />
              <StatCard icon="🔴" label="Emergency Cases" value={stats?.emergency_cases ?? '—'} color="#EF4444" urgent />
              <StatCard icon="📅" label="Pending Appts" value={stats?.pending_appointments ?? '—'} color="#F59E0B" />
            </div>

            {/* Charts row */}
            <div className={styles.chartsRow}>
              {/* Weekly trend */}
              <div className={`${styles.chartCard} card`}>
                <h3 className={styles.chartTitle}>📈 Weekly Consultations</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={TREND_DATA}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="day" tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={false} />
                    <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} axisLine={false} />
                    <Tooltip contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }} />
                    <Line type="monotone" dataKey="consultations" stroke="#38BDF8" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="emergency" stroke="#EF4444" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Urgency pie */}
              <div className={`${styles.chartCard} card`}>
                <h3 className={styles.chartTitle}>🎯 Urgency Distribution</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={4} dataKey="value">
                      {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className={styles.pieLegend}>
                  {pieData.map((d, i) => (
                    <span key={d.name} className={styles.legendItem} style={{ color: PIE_COLORS[i] }}>
                      ● {d.name}: {d.value}
                    </span>
                  ))}
                </div>
              </div>

              {/* Common symptoms */}
              <div className={`${styles.chartCard} card`}>
                <h3 className={styles.chartTitle}>🦠 Common Symptoms</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={stats?.common_symptoms || []} layout="vertical">
                    <XAxis type="number" tick={{ fill: '#94A3B8', fontSize: 11 }} axisLine={false} />
                    <YAxis type="category" dataKey="symptom" tick={{ fill: '#94A3B8', fontSize: 11 }} width={80} axisLine={false} />
                    <Tooltip contentStyle={{ background: '#111827', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8 }} />
                    <Bar dataKey="count" fill="#A855F7" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Recent emergencies */}
            <div className={`${styles.recentCases} card`}>
              <h3 className={styles.chartTitle}>🔴 Recent Emergency Cases</h3>
              {cases.filter(c => c.urgency_level === 'emergency').slice(0, 3).map(c => (
                <CaseRow key={c.id} case={c} onSummary={fetchSummary} />
              ))}
              {cases.filter(c => c.urgency_level === 'emergency').length === 0 && (
                <p className={styles.emptyState}>✅ No emergency cases right now</p>
              )}
            </div>
          </div>
        )}

        {/* ─── CASES TAB ────────────────────────────────────────────────────── */}
        {activeTab === 'cases' && (
          <div className={styles.casesContent}>
            <div className={styles.filterBar}>
              {['all', 'emergency', 'medium', 'low'].map(f => (
                <button
                  key={f}
                  className={`${styles.filterBtn} ${urgencyFilter === f ? styles.filterBtnActive : ''}`}
                  onClick={() => setUrgencyFilter(f)}
                  style={urgencyFilter === f && f !== 'all' ? { borderColor: URGENCY_COLORS[f as keyof typeof URGENCY_COLORS], color: URGENCY_COLORS[f as keyof typeof URGENCY_COLORS] } : {}}
                >
                  {f === 'all' ? '📋 All' : f === 'emergency' ? '🔴 Emergency' : f === 'medium' ? '🟡 Medium' : '🟢 Low'}
                  <span className={styles.filterCount}>
                    {f === 'all' ? cases.length : cases.filter(c => c.urgency_level === f).length}
                  </span>
                </button>
              ))}
            </div>

            <div className={styles.casesList}>
              {filteredCases.map(c => <CaseRow key={c.id} case={c} onSummary={fetchSummary} expanded />)}
              {filteredCases.length === 0 && (
                <p className={styles.emptyState}>No cases found for this filter.</p>
              )}
            </div>
          </div>
        )}

        {/* ─── APPOINTMENTS TAB ─────────────────────────────────────────────── */}
        {activeTab === 'appointments' && (
          <div className={styles.apptContent}>
            {appointments.length === 0 ? (
              <p className={styles.emptyState}>No appointments scheduled yet.</p>
            ) : (
              <div className={styles.apptList}>
                {appointments.map((a: any) => (
                  <div key={a.id} className={`${styles.apptCard} card`}>
                    <div className={styles.apptInfo}>
                      <div className={styles.apptName}>{a.patients?.name || 'Unknown Patient'}</div>
                      <div className={styles.apptMeta}>
                        Age {a.patients?.age} · {a.patients?.gender} · {a.patients?.contact}
                      </div>
                      {a.notes && <div className={styles.apptNotes}>{a.notes}</div>}
                    </div>
                    <div className={styles.apptRight}>
                      <div className={styles.apptDate}>
                        {a.date ? new Date(a.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                      </div>
                      <div className={styles.apptTime}>
                        {a.date ? new Date(a.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''}
                      </div>
                      <span className={`badge badge-${a.status === 'confirmed' ? 'low' : a.status === 'cancelled' ? 'emergency' : 'medium'}`}>
                        {a.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Case summary modal */}
      {selectedCase && (
        <div className={styles.summaryOverlay} onClick={() => setSelectedCase(null)}>
          <div className={styles.summaryModal} onClick={e => e.stopPropagation()}>
            <div className={styles.summaryHeader}>
              <h3>🩺 AI Case Summary</h3>
              <button className="btn btn-ghost btn-icon" onClick={() => setSelectedCase(null)}>✕</button>
            </div>
            <div className={styles.summaryPatient}>
              <strong>{selectedCase.patients?.name || 'Patient'}</strong>
              {' · '}{selectedCase.patients?.age}y · {selectedCase.patients?.gender}
              {' · '}
              <span className={`badge badge-${selectedCase.urgency_level}`}>
                {selectedCase.urgency_level}
              </span>
            </div>
            <div className={styles.summaryBody}>
              {summaryLoading ? (
                <div className={styles.summaryLoading}>
                  <div className="animate-spin">⟳</div>
                  <p>Generating AI summary...</p>
                </div>
              ) : (
                <pre className={styles.summaryText}>{caseSummary}</pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, color, urgent }: { icon: string; label: string; value: any; color: string; urgent?: boolean }) {
  return (
    <div className={`${styles.statCard} card ${urgent ? styles.statCardUrgent : ''}`}>
      <div className={styles.statIcon} style={{ background: `${color}18`, color }}>{icon}</div>
      <div>
        <div className={styles.statValue} style={{ color }}>{value}</div>
        <div className={styles.statLabel}>{label}</div>
      </div>
    </div>
  );
}

function CaseRow({ case: c, onSummary, expanded }: { case: Case; onSummary: (c: Case) => void; expanded?: boolean }) {
  const color = URGENCY_COLORS[c.urgency_level as keyof typeof URGENCY_COLORS] || '#94a3b8';
  return (
    <div className={styles.caseRow} style={{ borderLeftColor: color }}>
      <div className={styles.caseLeft}>
        <div className={styles.caseName}>{c.patients?.name || 'Anonymous'}</div>
        <div className={styles.caseMeta}>
          {c.patients?.age}y · {c.patients?.gender}
          {expanded && <> · <span style={{ color: 'var(--text-muted)' }}>{c.patients?.contact}</span></>}
        </div>
        <div className={styles.caseSymptoms}>{c.symptoms?.slice(0, 120)}{c.symptoms?.length > 120 ? '...' : ''}</div>
      </div>
      <div className={styles.caseRight}>
        <span className={`badge badge-${c.urgency_level}`}>{c.urgency_level}</span>
        <div className={styles.caseDate}>{new Date(c.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>
        <button className="btn btn-secondary btn-sm" onClick={() => onSummary(c)}>🤖 AI Summary</button>
      </div>
    </div>
  );
}
