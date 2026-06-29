import logging
import tempfile
import os
import base64

logger = logging.getLogger(__name__)


class TTSService:
    """
    Text-to-Speech using gTTS (Google TTS).
    Requires internet for first synthesis; responses are base64-encoded MP3.
    """

    LANG_MAP = {"en": "en", "ta": "ta"}

    async def synthesize(self, text: str, language: str = "en") -> str:
        """Convert text to base64-encoded MP3 audio."""
        lang_code = self.LANG_MAP.get(language, "en")
        try:
            from gtts import gTTS
            tts = gTTS(text=text[:500], lang=lang_code, slow=False)
            with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as tmp:
                tmp_path = tmp.name
            tts.save(tmp_path)
            with open(tmp_path, "rb") as f:
                audio_bytes = f.read()
            os.unlink(tmp_path)
            return base64.b64encode(audio_bytes).decode("utf-8")
        except ImportError:
            logger.warning("gTTS not installed. TTS disabled.")
            return ""
        except Exception as e:
            logger.error(f"TTS error: {e}")
            return ""

    async def synthesize_to_file(self, text: str, language: str = "en", output_path: str = None) -> str:
        """Save TTS output to a file and return file path."""
        lang_code = self.LANG_MAP.get(language, "en")
        try:
            from gtts import gTTS
            tts = gTTS(text=text, lang=lang_code, slow=False)
            path = output_path or tempfile.mktemp(suffix=".mp3")
            tts.save(path)
            return path
        except Exception as e:
            logger.error(f"TTS save error: {e}")
            return ""


tts_service = TTSService()
