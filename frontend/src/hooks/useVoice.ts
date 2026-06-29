'use client';
import { useState, useRef, useCallback } from 'react';
import { uploadAPI } from '@/lib/api';
import toast from 'react-hot-toast';

interface UseVoiceOptions {
  language?: 'en' | 'ta';
  onTranscribed?: (text: string, lang: string) => void;
}

export function useVoice({ language = 'en', onTranscribed }: UseVoiceOptions = {}) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Choose best supported MIME type
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/ogg';

      const mr = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];

      mr.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });

        if (blob.size < 1000) {
          toast.error('Recording too short. Please speak longer.');
          return;
        }

        setTranscribing(true);
        try {
          const { data } = await uploadAPI.voice(blob, language);
          if (data.text) {
            setTranscript(data.text);
            onTranscribed?.(data.text, data.language || language);
            toast.success(`Transcribed (${data.language === 'ta' ? 'Tamil' : 'English'})`);
          } else {
            toast.error('Could not transcribe. Try again.');
          }
        } catch {
          toast.error('Voice transcription failed. Is Whisper loaded?');
        } finally {
          setTranscribing(false);
        }
      };

      mr.start(250); // collect data every 250ms
      mediaRecorderRef.current = mr;
      setRecording(true);
      toast.success(`🎤 Recording started — speak now`);
    } catch (err: any) {
      if (err.name === 'NotAllowedError') {
        toast.error('Microphone permission denied. Please allow mic access.');
      } else {
        toast.error('Could not start recording.');
      }
    }
  }, [language, onTranscribed]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  }, [recording]);

  const toggleRecording = useCallback(() => {
    if (recording) stopRecording();
    else startRecording();
  }, [recording, startRecording, stopRecording]);

  return {
    recording,
    transcribing,
    transcript,
    startRecording,
    stopRecording,
    toggleRecording,
  };
}
