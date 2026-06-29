'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import styles from './page.module.css';

const FEATURES = [
  { icon: '🤖', title: 'AI-Powered Diagnosis', desc: 'Local LLM (Gemma) analyzes symptoms and suggests possible conditions offline.' },
  { icon: '🗣️', title: 'Voice in Tamil & English', desc: 'Speak naturally — Whisper AI transcribes Tamil and English with high accuracy.' },
  { icon: '🖼️', title: 'Prescription OCR', desc: 'Upload prescriptions or reports — AI extracts medicines, dosages, and dates.' },
  { icon: '🔴 🟡 🟢', title: 'Smart Triage', desc: 'Instantly categorized as Emergency, Needs Doctor, or Safe to treat at home.' },
  { icon: '📅', title: 'Appointment Booking', desc: 'Book doctor appointments with email confirmation and calendar integration.' },
  { icon: '🏥', title: 'Doctor Dashboard', desc: 'Doctors view AI summaries, patient history, and manage appointments.' },
];

const STATS = [
  { value: '50K+', label: 'Patients Served' },
  { value: '98%', label: 'Accuracy Rate' },
  { value: '2', label: 'Languages Supported' },
  { value: '24/7', label: 'AI Availability' },
];

export default function HomePage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <main className={styles.main}>
      {/* Animated background */}
      <div className={styles.bgOrbs}>
        <div className={`${styles.orb} ${styles.orb1}`} />
        <div className={`${styles.orb} ${styles.orb2}`} />
        <div className={`${styles.orb} ${styles.orb3}`} />
      </div>

      {/* Navbar */}
      <nav className={styles.nav}>
        <div className={styles.navBrand}>
          <span className={styles.navLogo}>⚕️</span>
          <span className={styles.navTitle}>OmniCare</span>
        </div>
        <div className={styles.navLinks}>
          <Link href="/chat" className="btn btn-primary btn-sm">
            Start Consultation
          </Link>
          <Link href="/doctor" className="btn btn-secondary btn-sm">
            Doctor Portal
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className={`${styles.hero} ${mounted ? 'animate-fade-in' : ''}`}>
        <div className={styles.heroBadge}>
          <span>🇮🇳</span> Tamil + English AI Healthcare
        </div>
        <h1 className={styles.heroTitle}>
          Your AI Healthcare
          <br />
          <span className="gradient-text">Companion</span>
        </h1>
        <p className={styles.heroDesc}>
          Chat with an intelligent doctor assistant, get instant triage, 
          upload prescriptions for OCR analysis, and connect with real doctors — 
          all offline, all private.
        </p>
        <div className={styles.heroActions}>
          <Link href="/chat" className="btn btn-primary btn-lg animate-glow">
            💬 Start Free Consultation
          </Link>
          <Link href="/doctor" className="btn btn-secondary btn-lg">
            🏥 Doctor Dashboard
          </Link>
        </div>
        <p className={styles.disclaimer}>
          ⚕️ AI does not replace professional medical advice. In emergency call <strong>108</strong>.
        </p>
      </section>

      {/* Stats */}
      <section className={styles.stats}>
        {STATS.map((stat) => (
          <div key={stat.label} className={`${styles.statCard} glass-card`}>
            <div className={styles.statValue}>{stat.value}</div>
            <div className={styles.statLabel}>{stat.label}</div>
          </div>
        ))}
      </section>

      {/* Features */}
      <section className={styles.features}>
        <div className={styles.sectionHeader}>
          <h2>Everything You Need</h2>
          <p>A complete healthcare AI platform built for real-world use</p>
        </div>
        <div className={styles.featureGrid}>
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              className={`${styles.featureCard} glass-card`}
              style={{ animationDelay: `${i * 0.1}s` }}
            >
              <div className={styles.featureIcon}>{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Triage preview */}
      <section className={styles.triageSection}>
        <div className={styles.sectionHeader}>
          <h2>Smart Triage System</h2>
          <p>AI instantly classifies your condition so you know what to do</p>
        </div>
        <div className={styles.triageCards}>
          <div className={`${styles.triageCard} ${styles.triageLow}`}>
            <span className={styles.triageEmoji}>🟢</span>
            <h3>Safe at Home</h3>
            <p>Common cold, mild headache — home remedies suggested</p>
          </div>
          <div className={`${styles.triageCard} ${styles.triageMedium}`}>
            <span className={styles.triageEmoji}>🟡</span>
            <h3>See a Doctor</h3>
            <p>Persistent fever, infections — appointment booking opened</p>
          </div>
          <div className={`${styles.triageCard} ${styles.triageEmergency}`}>
            <span className={styles.triageEmoji}>🔴</span>
            <h3>Emergency</h3>
            <p>Chest pain, stroke — call 108 immediately</p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className={styles.cta}>
        <div className={`${styles.ctaCard} glass-card`}>
          <h2>Ready to consult the AI?</h2>
          <p>Free, private, works offline. No data leaves your device.</p>
          <Link href="/chat" className="btn btn-primary btn-lg">
            💬 Start Now — It's Free
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className={styles.footer}>
        <p>© 2024 OmniCare · Built with ❤️ for better healthcare access</p>
        <p className={styles.footerDisclaimer}>
          This platform does not provide medical diagnosis. Always consult a licensed physician.
        </p>
      </footer>
    </main>
  );
}
