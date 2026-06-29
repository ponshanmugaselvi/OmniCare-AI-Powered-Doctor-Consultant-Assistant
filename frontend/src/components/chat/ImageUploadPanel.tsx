'use client';
import { useState, useRef } from 'react';
import { uploadAPI } from '@/lib/api';
import toast from 'react-hot-toast';
import styles from './ImageUploadPanel.module.css';

interface Props {
  patientId: string | null;
  onClose: () => void;
  onExtracted: (text: string) => void;
}

export default function ImageUploadPanel({ patientId, onClose, onExtracted }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ text: string; medicines: string[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (f: File) => {
    if (!f.type.startsWith('image/')) {
      toast.error('Please upload an image file (JPG, PNG, etc.)');
      return;
    }
    setFile(f);
    setResult(null);
    const reader = new FileReader();
    reader.onload = e => setPreview(e.target?.result as string);
    reader.readAsDataURL(f);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files[0];
    if (dropped) handleFile(dropped);
  };

  const processImage = async () => {
    if (!file) return;
    setLoading(true);
    try {
      const { data } = await uploadAPI.image(file, patientId || undefined);
      const text = data.extracted_text;
      const medicines = data.structured_data?.medicines || [];
      setResult({ text, medicines });
      if (!text) toast.error('No text could be extracted. Try a clearer image.');
      else toast.success('Text extracted successfully!');
    } catch (err: any) {
      toast.error('OCR failed. Is Tesseract installed and backend running?');
      // Demo mode fallback
      setResult({
        text: 'Tab. Paracetamol 500mg — 1 tablet three times daily\nTab. Amoxicillin 250mg — 1 tablet twice daily for 5 days',
        medicines: ['Paracetamol 500mg', 'Amoxicillin 250mg'],
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h3>📄 Upload Prescription / Report</h3>
        <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose}>✕</button>
      </div>

      {!preview ? (
        <div
          className={styles.dropzone}
          onClick={() => fileRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={e => e.preventDefault()}
        >
          <div className={styles.dropIcon}>🖼️</div>
          <p>Drop image here or <strong>click to browse</strong></p>
          <p className={styles.dropHint}>Supports JPG, PNG, WebP, BMP, TIFF</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
        </div>
      ) : (
        <div className={styles.previewArea}>
          <img src={preview} alt="Preview" className={styles.previewImg} />
          <div className={styles.previewActions}>
            <button className="btn btn-secondary btn-sm" onClick={() => { setPreview(null); setFile(null); setResult(null); }}>
              ✕ Remove
            </button>
            <button className="btn btn-primary btn-sm" onClick={processImage} disabled={loading}>
              {loading ? '⟳ Extracting...' : '🔍 Extract Text (OCR)'}
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className={styles.resultArea}>
          <div className={styles.resultTitle}>📋 Extracted Content</div>
          {result.medicines.length > 0 && (
            <div className={styles.medicines}>
              {result.medicines.map((m, i) => (
                <span key={i} className={styles.medicineTag}>{m}</span>
              ))}
            </div>
          )}
          <pre className={styles.extractedText}>{result.text}</pre>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => onExtracted(result.text)}
            style={{ width: '100%', marginTop: 8 }}
          >
            📤 Send to AI for Analysis
          </button>
        </div>
      )}
    </div>
  );
}
