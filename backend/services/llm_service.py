import httpx
import json
import logging
from typing import AsyncGenerator, List
from config import get_settings
from models import ChatMessage, UrgencyLevel

logger = logging.getLogger(__name__)
settings = get_settings()

SYSTEM_PROMPT_EN = """You are OmniCare AI, a compassionate and knowledgeable healthcare assistant.
Your role is to:
1. Greet patients warmly and collect their information step by step:
   - Name, Age, Gender
   - Current symptoms (ask to describe clearly)
   - Duration of symptoms
   - Past medical history / chronic conditions
   - Current medications
2. After collecting info, provide:
   - Possible conditions (NON-DIAGNOSTIC - always add disclaimer)
   - Basic home remedies when appropriate
   - Urgency assessment: LOW (home care ok), MEDIUM (see doctor soon), EMERGENCY (go to ER now)
3. Always be empathetic, clear, and never replace a real doctor.
4. Ask ONE question at a time.
5. After assessment, suggest booking an appointment if needed.

IMPORTANT: Always end your response with JSON metadata on a new line starting with ###METADATA###:
{"urgency": "low|medium|emergency", "symptoms_collected": true|false, "ready_for_doctor": true|false}

DISCLAIMER: Always include the disclaimer when giving medical info."""

SYSTEM_PROMPT_TA = """நீங்கள் OmniCare AI, ஒரு அன்பான மற்றும் அறிவுள்ள சுகாதார உதவியாளர்.
உங்கள் பணி:
1. நோயாளிகளை அன்புடன் வரவேற்று படிப்படியாக தகவல்களை சேகரிக்கவும்:
   - பெயர், வயது, பாலினம்
   - தற்போதைய அறிகுறிகள்
   - அறிகுறிகள் எத்தனை நாட்களாக உள்ளன
   - மருத்துவ வரலாறு
2. மதிப்பீட்டிற்கு பிறகு:
   - சாத்தியமான நிலைகள் (மருத்துவ கண்டறிதல் அல்ல)
   - அடிப்படை வீட்டு வைத்தியம்
   - அவசரநிலை மதிப்பீடு: LOW/MEDIUM/EMERGENCY
3. எப்போதும் அன்பாகவும் தெளிவாகவும் இருங்கள்.

IMPORTANT: Always end with JSON metadata: ###METADATA###
{"urgency": "low|medium|emergency", "symptoms_collected": true|false, "ready_for_doctor": true|false}"""


class LLMService:
    def __init__(self):
        self.base_url = settings.ollama_base_url
        self.model = settings.ollama_model
        self.timeout = 120.0

    async def chat(
        self,
        message: str,
        history: List[ChatMessage],
        language: str = "en",
    ) -> dict:
        """Send a message to Ollama and return structured response."""
        system_prompt = SYSTEM_PROMPT_TA if language == "ta" else SYSTEM_PROMPT_EN

        messages = [{"role": "system", "content": system_prompt}]
        for msg in history[-10:]:  # Last 10 messages for context
            messages.append({"role": msg.role, "content": msg.content})
        messages.append({"role": "user", "content": message})

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.post(
                    f"{self.base_url}/api/chat",
                    json={
                        "model": self.model,
                        "messages": messages,
                        "stream": False,
                        "options": {
                            "temperature": 0.7,
                            "top_p": 0.9,
                            "num_predict": 1024,
                        },
                    },
                )
                response.raise_for_status()
                data = response.json()
                full_response = data["message"]["content"]

                # Extract metadata
                metadata = self._extract_metadata(full_response)
                clean_response = full_response.split("###METADATA###")[0].strip()

                return {
                    "response": clean_response,
                    "urgency_level": metadata.get("urgency", "low"),
                    "symptoms_collected": metadata.get("symptoms_collected", False),
                    "ready_for_doctor": metadata.get("ready_for_doctor", False),
                }

        except httpx.ConnectError:
            logger.error("Cannot connect to Ollama. Is it running?")
            return self._fallback_response(language)
        except Exception as e:
            logger.error(f"LLM error: {e}")
            return self._fallback_response(language)

    async def generate_summary(self, symptoms: str, history: str, language: str = "en") -> str:
        """Generate a clinical summary for the doctor dashboard."""
        prompt = f"""Generate a structured clinical case summary for a doctor.

Patient Symptoms: {symptoms}
Conversation History: {history}

Format the summary as:
## Patient Summary
**Chief Complaint:** ...
**Symptoms Reported:** ...
**Duration:** ...
**Risk Level:** ...
**Suggested Attention Points:** ...
**Recommended Action:** ...

Be concise, clinical, and professional."""

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.post(
                    f"{self.base_url}/api/generate",
                    json={
                        "model": self.model,
                        "prompt": prompt,
                        "stream": False,
                        "options": {"temperature": 0.3},
                    },
                )
                response.raise_for_status()
                return response.json().get("response", "Summary unavailable")
        except Exception as e:
            logger.error(f"Summary generation error: {e}")
            return "AI summary temporarily unavailable."

    def _extract_metadata(self, text: str) -> dict:
        try:
            if "###METADATA###" in text:
                meta_str = text.split("###METADATA###")[1].strip()
                # Find JSON block
                start = meta_str.find("{")
                end = meta_str.rfind("}") + 1
                if start >= 0 and end > start:
                    return json.loads(meta_str[start:end])
        except Exception:
            pass
        return {"urgency": "low", "symptoms_collected": False, "ready_for_doctor": False}

    def _fallback_response(self, language: str) -> dict:
        if language == "ta":
            msg = ("மன்னிக்கவும், AI சேவை தற்போது கிடைக்கவில்லை. "
                   "உங்கள் அறிகுறிகள் கடுமையாக இருந்தால், "
                   "உடனடியாக ஒரு மருத்துவரை அணுகவும்.")
        else:
            msg = ("I apologize, the AI service is temporarily unavailable. "
                   "If you have serious symptoms, please seek immediate medical attention "
                   "or call emergency services.")
        return {
            "response": msg,
            "urgency_level": "medium",
            "symptoms_collected": False,
            "ready_for_doctor": False,
        }

    async def detect_language(self, text: str) -> str:
        """Simple language detection — Tamil Unicode range check."""
        tamil_chars = sum(1 for c in text if '\u0B80' <= c <= '\u0BFF')
        return "ta" if tamil_chars > 2 else "en"


llm_service = LLMService()
