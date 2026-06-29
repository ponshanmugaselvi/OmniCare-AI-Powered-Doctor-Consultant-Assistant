'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { chatAPI, uploadAPI, patientAPI, appointmentAPI } from '@/lib/api';
import ReactMarkdown from 'react-markdown';
import toast from 'react-hot-toast';
import Link from 'next/link';
import styles from './chat.module.css';
import AppointmentModal from '@/components/chat/AppointmentModal';
import PatientFormModal from '@/components/chat/PatientFormModal';
import ImageUploadPanel from '@/components/chat/ImageUploadPanel';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  urgency?: 'low' | 'medium' | 'emergency';
  suggestedActions?: string[];
}

const WELCOME_MESSAGE: Message = {
  id: 'welcome',
  role: 'assistant',
  content: `# 👋 வணக்கம்! Hello! I'm OmniCare AI

I'm your bilingual healthcare assistant. I can help you in **Tamil** or **English**.

To get started, I'll need a few details:
- Your **name**, age, and gender
- Your **current symptoms**
- How long you've been experiencing them

**Please describe what's bothering you today.** 🩺

---
*⚕️ Disclaimer: I do not replace a real doctor. In emergencies, call **108** immediately.*`,
  timestamp: new Date(),
};

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [language, setLanguage] = useState<'en' | 'ta'>('en');
  const [recording, setRecording] = useState(false);
  const [consultationId, setConsultationId] = useState<string | null>(null);
  const [patientId, setPatientId] = useState<string | null>(null);
  const [urgency, setUrgency] = useState<'low' | 'medium' | 'emergency'>('low');
  const [showAppointment, setShowAppointment] = useState(false);
  const [showPatientForm, setShowPatientForm] = useState(false);
  const [showImagePanel, setShowImagePanel] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const audioChunks = useRef<Blob[]>([]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
      inputRef.current.style.height = `${inputRef.current.scrollHeight}px`;
    }
  }, [input]);

  // Show patient form after first user message
  useEffect(() => {
    const userMessages = messages.filter(m => m.role === 'user');
    if (userMessages.length === 1 && !patientId) {
      setShowPatientForm(true);
    }
  }, [messages, patientId]);

  const addMessage = (msg: Omit<Message, 'id' | 'timestamp'>) => {
    setMessages(prev => [...prev, {
      ...msg,
      id: Math.random().toString(36).slice(2),
      timestamp: new Date(),
    }]);
  };

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || loading) return;
    setInput('');
    setLoading(true);

    addMessage({ role: 'user', content: text });

    try {
      const history = messages.slice(-10).map(m => ({
        role: m.role,
        content: m.content,
      }));

      const { data } = await chatAPI.send({
        message: text,
        patient_id: patientId || undefined,
        consultation_id: consultationId || undefined,
        language,
        conversation_history: history,
      });

      const newUrgency = data.urgency_level as 'low' | 'medium' | 'emergency';
      setUrgency(newUrgency);
      if (!consultationId) setConsultationId(data.consultation_id);

      addMessage({
        role: 'assistant',
        content: data.response,
        urgency: newUrgency,
        suggestedActions: data.suggested_actions,
      });

      // Auto-show appointment booking for medium+ urgency
      if (newUrgency !== 'low' && messages.length > 6) {
        setTimeout(() => setShowAppointment(true), 1500);
      }

      // TTS
      if (audioEnabled && data.response) {
        try {
          const ttsRes = await chatAPI.tts(data.response.slice(0, 400), language);
          if (ttsRes.data.audio_base64) {
            const audio = new Audio(`data:audio/mp3;base64,${ttsRes.data.audio_base64}`);
            audio.play();
          }
        } catch { /* TTS is optional */ }
      }
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Failed to get response. Is the backend running?';
      toast.error(msg);
      addMessage({ role: 'assistant', content: `⚠️ ${msg}` });
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }, [messages, loading, patientId, consultationId, language, audioEnabled]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      audioChunks.current = [];
      mr.ondataavailable = e => audioChunks.current.push(e.data);
      mr.onstop = async () => {
        const blob = new Blob(audioChunks.current, { type: 'audio/webm' });
        stream.getTracks().forEach(t => t.stop());
        try {
          const { data } = await uploadAPI.voice(blob, language);
          if (data.text) {
            setInput(data.text);
            if (data.language !== language) setLanguage(data.language);
          } else {
            toast.error('Could not transcribe audio. Please try again.');
          }
        } catch {
          toast.error('Voice transcription failed.');
        }
      };
      mr.start();
      setMediaRecorder(mr);
      setRecording(true);
      toast.success(`Recording started (${language === 'ta' ? 'Tamil' : 'English'})...`);
    } catch {
      toast.error('Microphone access denied.');
    }
  };

  const stopRecording = () => {
    mediaRecorder?.stop();
    setRecording(false);
    setMediaRecorder(null);
  };

  const getUrgencyBar = () => {
    const map = {
      low: { label: '🟢 Low Risk', color: '#22c55e', pct: 20 },
      medium: { label: '🟡 Needs Doctor', color: '#f59e0b', pct: 60 },
      emergency: { label: '🔴 EMERGENCY', color: '#ef4444', pct: 100 },
    };
    return map[urgency];
  };

  const ub = getUrgencyBar();

  return (
    <div className={styles.layout}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <Link href="/" className={styles.sidebarLogo}>
          <span>⚕️</span>
          <span>OmniCare</span>
        </Link>

        <div className={styles.urgencyPanel}>
          <div className={styles.urgencyLabel}>{ub.label}</div>
          <div className={styles.urgencyBar}>
            <div
              className={styles.urgencyFill}
              style={{ width: `${ub.pct}%`, background: ub.color }}
            />
          </div>
        </div>

        <div className={styles.sidebarSection}>
          <div className={styles.sidebarTitle}>Language</div>
          <div className={styles.langToggle}>
            <button
              className={`${styles.langBtn} ${language === 'en' ? styles.langActive : ''}`}
              onClick={() => setLanguage('en')}
            >🇬🇧 English</button>
            <button
              className={`${styles.langBtn} ${language === 'ta' ? styles.langActive : ''}`}
              onClick={() => setLanguage('ta')}
            >🇮🇳 தமிழ்</button>
          </div>
        </div>

        <div className={styles.sidebarSection}>
          <div className={styles.sidebarTitle}>Tools</div>
          <button
            className={`${styles.sidebarBtn} ${showImagePanel ? styles.sidebarBtnActive : ''}`}
            onClick={() => setShowImagePanel(!showImagePanel)}
          >
            <span>🖼️</span> Upload Prescription
          </button>
          <button
            className={`${styles.sidebarBtn} ${audioEnabled ? styles.sidebarBtnActive : ''}`}
            onClick={() => setAudioEnabled(!audioEnabled)}
          >
            <span>🔊</span> {audioEnabled ? 'TTS On' : 'TTS Off'}
          </button>
          <button
            className={styles.sidebarBtn}
            onClick={() => setShowAppointment(true)}
          >
            <span>📅</span> Book Appointment
          </button>
        </div>

        {patientId && (
          <div className={styles.sidebarSection}>
            <div className={styles.sidebarTitle}>Session</div>
            <div className={styles.sessionInfo}>
              <div>Patient ID</div>
              <code>{patientId.slice(0, 8)}...</code>
            </div>
          </div>
        )}

        <div className={styles.sidebarFooter}>
          <Link href="/doctor" className="btn btn-secondary btn-sm" style={{ width: '100%' }}>
            🏥 Doctor Portal
          </Link>
        </div>
      </aside>

      {/* Main chat area */}
      <main className={styles.chatMain}>
        {/* Header */}
        <header className={styles.chatHeader}>
          <div className={styles.chatHeaderLeft}>
            <div className={styles.aiAvatar}>🤖</div>
            <div>
              <div className={styles.chatHeaderTitle}>OmniCare AI</div>
              <div className={styles.chatHeaderSub}>
                {loading ? (
                  <span className={styles.typingStatus}>● Thinking...</span>
                ) : (
                  <span className={styles.onlineStatus}>● Online — Local LLM Active</span>
                )}
              </div>
            </div>
          </div>
          <div className={styles.chatHeaderRight}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => { setMessages([WELCOME_MESSAGE]); setConsultationId(null); setUrgency('low'); }}
            >
              🔄 New Chat
            </button>
          </div>
        </header>

        {/* Messages */}
        <div className={styles.messages}>
          {messages.map((msg) => (
            <div key={msg.id} className={`${styles.messageRow} ${msg.role === 'user' ? styles.userRow : styles.aiRow}`}>
              {msg.role === 'assistant' && <div className={styles.aiAvatarSmall}>🤖</div>}
              <div className={`${styles.bubble} ${msg.role === 'user' ? styles.userBubble : styles.aiBubble}`}>
                {msg.role === 'assistant' ? (
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                ) : (
                  <p style={{ margin: 0 }}>{msg.content}</p>
                )}
                {msg.urgency && msg.urgency !== 'low' && (
                  <div className={`badge badge-${msg.urgency}`} style={{ marginTop: 10 }}>
                    {msg.urgency === 'emergency' ? '🔴 EMERGENCY — Call 108' : '🟡 Book Appointment Recommended'}
                  </div>
                )}
                {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                  <div className={styles.actions}>
                    <div className={styles.actionsTitle}>Suggested Actions:</div>
                    {msg.suggestedActions.map((a, i) => (
                      <div key={i} className={styles.actionItem}>
                        <span>→</span> {a}
                      </div>
                    ))}
                  </div>
                )}
                <div className={styles.timestamp}>
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          ))}

          {loading && (
            <div className={`${styles.messageRow} ${styles.aiRow}`}>
              <div className={styles.aiAvatarSmall}>🤖</div>
              <div className={`${styles.bubble} ${styles.aiBubble}`}>
                <div className="typing-dots">
                  <span /><span /><span />
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Image upload panel */}
        {showImagePanel && (
          <ImageUploadPanel
            patientId={patientId}
            onClose={() => setShowImagePanel(false)}
            onExtracted={(text) => {
              setShowImagePanel(false);
              sendMessage(`I have uploaded a prescription/report. Here's the extracted content: ${text}`);
            }}
          />
        )}

        {/* Input area */}
        <div className={styles.inputArea}>
          <div className={styles.inputWrapper}>
            <textarea
              ref={inputRef}
              className={styles.chatInput}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={language === 'ta' ? 'உங்கள் அறிகுறிகளை தமிழில் அல்லது ஆங்கிலத்தில் தட்டச்சு செய்யுங்கள்...' : 'Describe your symptoms in Tamil or English...'}
              rows={1}
              maxLength={2000}
            />
            <div className={styles.inputActions}>
              <button
                className={`btn btn-ghost btn-icon ${recording ? styles.recordingBtn : ''}`}
                onClick={recording ? stopRecording : startRecording}
                title={recording ? 'Stop recording' : 'Start voice input'}
              >
                {recording ? '⏹️' : '🎤'}
              </button>
              <button
                className={`btn btn-ghost btn-icon`}
                onClick={() => setShowImagePanel(!showImagePanel)}
                title="Upload image"
              >
                📎
              </button>
              <button
                className="btn btn-primary btn-icon"
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || loading}
              >
                {loading ? <span className="animate-spin">⟳</span> : '➤'}
              </button>
            </div>
          </div>
          <div className={styles.inputHint}>
            Press <kbd>Enter</kbd> to send • <kbd>Shift+Enter</kbd> for new line • 🎤 for voice
          </div>
        </div>
      </main>

      {/* Modals */}
      {showPatientForm && (
        <PatientFormModal
          onClose={() => setShowPatientForm(false)}
          onSaved={(id) => { setPatientId(id); setShowPatientForm(false); }}
        />
      )}
      {showAppointment && (
        <AppointmentModal
          patientId={patientId}
          consultationId={consultationId}
          urgency={urgency}
          onClose={() => setShowAppointment(false)}
        />
      )}
    </div>
  );
}
