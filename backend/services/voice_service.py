import logging
import tempfile
import os
from pathlib import Path

logger = logging.getLogger(__name__)


class VoiceService:
    """
    Handles speech-to-text transcription.
    Uses faster-whisper if installed, otherwise returns a helpful error.
    Install separately: pip install faster-whisper
    """

    def _get_model(self):
        try:
            from faster_whisper import WhisperModel
            from config import get_settings
            settings = get_settings()
            return WhisperModel(settings.whisper_model, device="cpu", compute_type="int8")
        except ImportError:
            return None
        except Exception as e:
            logger.error(f"Failed to load faster-whisper: {e}")
            return None

    async def transcribe(self, audio_path: str, language: str = None) -> dict:
        """Transcribe audio file to text. Supports Tamil (ta) and English (en)."""
        model = self._get_model()
        if model is None:
            return {
                "text": "",
                "language": language or "en",
                "error": "Voice model not available. Install faster-whisper: pip install faster-whisper",
            }
        try:
            lang_code = None
            if language in ("ta", "en"):
                lang_code = language
            segments, info = model.transcribe(audio_path, language=lang_code, beam_size=5)
            full_text = " ".join(seg.text for seg in segments).strip()
            detected = "ta" if (info.language or "").startswith("ta") else "en"
            return {
                "text": full_text,
                "language": detected,
                "confidence": round(info.language_probability, 2) if info.language_probability else None,
            }
        except Exception as e:
            logger.error(f"Transcription error: {e}")
            return {"text": "", "language": "en", "error": str(e)}

    async def transcribe_bytes(self, audio_bytes: bytes, filename: str = "audio.wav") -> dict:
        """Transcribe from raw bytes (uploaded file)."""
        suffix = Path(filename).suffix or ".wav"
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            tmp.write(audio_bytes)
            tmp_path = tmp.name
        try:
            return await self.transcribe(tmp_path)
        finally:
            try:
                os.unlink(tmp_path)
            except Exception:
                pass


voice_service = VoiceService()
