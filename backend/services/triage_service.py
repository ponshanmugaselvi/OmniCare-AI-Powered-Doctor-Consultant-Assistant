from models import UrgencyLevel
from typing import List


# Symptom keyword banks for triage
EMERGENCY_KEYWORDS = [
    "chest pain", "heart attack", "can't breathe", "cannot breathe",
    "shortness of breath", "stroke", "unconscious", "seizure", "fits",
    "severe bleeding", "blood vomiting", "paralysis", "sudden numbness",
    "crushing chest", "allergic reaction", "anaphylaxis", "overdose",
    "suicide", "self-harm", "diabetic coma", "severe head injury",
    # Tamil
    "மார்பு வலி", "இதய அடைப்பு", "மூச்சு திணறல்", "வலிப்பு",
]

MEDIUM_KEYWORDS = [
    "fever", "high temperature", "persistent cough", "difficulty breathing",
    "severe headache", "migraine", "vomiting", "diarrhea", "rash",
    "swelling", "infection", "urinary tract", "kidney pain", "appendix",
    "yellow eyes", "jaundice", "blood in urine", "blood in stool",
    # Tamil
    "காய்ச்சல்", "தலைவலி", "வாந்தி", "வயிற்றுப்போக்கு",
]

LOW_KEYWORDS = [
    "cold", "cough", "runny nose", "sore throat", "headache", "fatigue",
    "tired", "mild pain", "muscle ache", "indigestion", "bloating",
    "constipation", "minor cut", "bruise", "insomnia", "stress",
    # Tamil
    "சளி", "இருமல்", "தலைவலி", "வலி",
]


class TriageService:
    """Smart triage engine that categorizes patient urgency."""

    def assess_urgency(self, symptoms_text: str) -> UrgencyLevel:
        """Keyword-based urgency assessment (fast, offline)."""
        text_lower = symptoms_text.lower()

        for kw in EMERGENCY_KEYWORDS:
            if kw in text_lower:
                return UrgencyLevel.emergency

        for kw in MEDIUM_KEYWORDS:
            if kw in text_lower:
                return UrgencyLevel.medium

        return UrgencyLevel.low

    def get_urgency_display(self, level: UrgencyLevel) -> dict:
        """Get display info for urgency level."""
        return {
            UrgencyLevel.low: {
                "emoji": "🟢",
                "label": "Low Priority",
                "color": "#22c55e",
                "message": "Your symptoms appear mild. Home remedies may help. Monitor your condition.",
                "message_ta": "உங்கள் அறிகுறிகள் லேசானவை. வீட்டு வைத்தியம் உதவலாம்.",
                "action": "home_care",
            },
            UrgencyLevel.medium: {
                "emoji": "🟡",
                "label": "Needs Medical Attention",
                "color": "#f59e0b",
                "message": "Your symptoms need medical evaluation. Please book an appointment soon.",
                "message_ta": "உங்கள் அறிகுறிகளுக்கு மருத்துவ மதிப்பீடு தேவை. விரைவில் சந்திப்பை முன்பதிவு செய்யுங்கள்.",
                "action": "book_appointment",
            },
            UrgencyLevel.emergency: {
                "emoji": "🔴",
                "label": "EMERGENCY",
                "color": "#ef4444",
                "message": "⚠️ EMERGENCY: Please call 108 immediately or go to the nearest emergency room!",
                "message_ta": "⚠️ அவசரநிலை: உடனடியாக 108 ஐ அழைக்கவும் அல்லது அருகிலுள்ள மருத்துவமனைக்கு செல்லுங்கள்!",
                "action": "emergency",
            },
        }[level]

    def get_home_remedies(self, symptoms_text: str, language: str = "en") -> List[str]:
        """Return basic home remedies for common symptoms."""
        text_lower = symptoms_text.lower()
        remedies = []

        if any(kw in text_lower for kw in ["cold", "cough", "சளி", "இருமல்"]):
            if language == "ta":
                remedies += ["சூடான நீர் குடிக்கவும்", "தேன்-இஞ்சி குடிக்கவும்", "நன்கு ஓய்வு எடுக்கவும்"]
            else:
                remedies += ["Drink warm water frequently", "Honey and ginger tea helps", "Rest adequately"]

        if any(kw in text_lower for kw in ["headache", "தலைவலி"]):
            if language == "ta":
                remedies += ["போதுமான தண்ணீர் குடிக்கவும்", "இருண்ட அமைதியான இடத்தில் ஓய்வு எடுக்கவும்"]
            else:
                remedies += ["Stay hydrated", "Rest in a dark, quiet room", "Apply cold compress"]

        if any(kw in text_lower for kw in ["fever", "காய்ச்சல்"]):
            if language == "ta":
                remedies += ["நீரேற்றமாக இருங்கள்", "மென்மையான உணவு சாப்பிடுங்கள்"]
            else:
                remedies += ["Stay hydrated", "Use a cool compress on forehead", "Take Paracetamol if needed"]

        return remedies[:5]  # Max 5 remedies


triage_service = TriageService()
