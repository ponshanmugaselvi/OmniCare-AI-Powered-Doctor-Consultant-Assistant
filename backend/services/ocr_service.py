import re
import json
import logging
from pathlib import Path
from PIL import Image
import pytesseract

logger = logging.getLogger(__name__)

# Windows path to tesseract — update if different
pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"


class OCRService:
    """Extracts text from medical images (prescriptions, reports, tablets)."""

    MEDICINE_PATTERNS = [
        r'\b[A-Z][a-z]+(?:in|ol|am|ex|en|il|ide|ine|ate|ium)\b',
        r'\b\d+\s*(?:mg|ml|mcg|g|IU|units?)\b',
        r'\b(?:Tab|Cap|Syp|Inj|Oint|Gel|Drop|Susp)\.?\s+\w+\b',
    ]

    DATE_PATTERN = r'\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b'
    DOSAGE_PATTERN = r'\b\d+\s*(?:mg|ml|mcg|g)\b'
    FREQUENCY_PATTERN = r'\b(?:once|twice|thrice|OD|BD|TDS|QID|SOS|PRN|HS|AC|PC)\b'

    def extract_text(self, image_path: str) -> str:
        """Run OCR on an image file."""
        try:
            img = Image.open(image_path)
            # Enhance for better OCR
            img = img.convert("L")  # Grayscale
            text = pytesseract.image_to_string(
                img,
                lang="eng+tam",  # English + Tamil
                config="--psm 6 --oem 3",
            )
            return text.strip()
        except Exception as e:
            logger.error(f"OCR error: {e}")
            return ""

    def extract_structured_data(self, raw_text: str) -> dict:
        """Parse extracted OCR text into structured medical data."""
        medicines = []
        for pattern in self.MEDICINE_PATTERNS:
            found = re.findall(pattern, raw_text, re.IGNORECASE)
            medicines.extend(found)

        dates = re.findall(self.DATE_PATTERN, raw_text)
        dosages = re.findall(self.DOSAGE_PATTERN, raw_text, re.IGNORECASE)
        frequencies = re.findall(self.FREQUENCY_PATTERN, raw_text, re.IGNORECASE)

        # Extract doctor name (lines starting with "Dr.")
        doctor_matches = re.findall(r'Dr\.?\s+[A-Z][a-zA-Z\s]+', raw_text)

        # Extract patient name (look for "Name:" prefix)
        patient_name = ""
        name_match = re.search(r'(?:Patient\s+)?Name\s*[:]\s*([A-Za-z\s]+)', raw_text, re.I)
        if name_match:
            patient_name = name_match.group(1).strip()

        return {
            "medicines": list(set(medicines)),
            "dosages": dosages,
            "frequencies": list(set(frequencies)),
            "dates": dates,
            "doctor_name": doctor_matches[0] if doctor_matches else None,
            "patient_name": patient_name or None,
            "raw_line_count": len(raw_text.splitlines()),
        }

    def process_image(self, image_path: str) -> dict:
        """Full pipeline: extract text + structure it."""
        raw_text = self.extract_text(image_path)
        if not raw_text:
            return {
                "extracted_text": "",
                "structured_data": {},
                "error": "Could not extract text from image",
            }
        structured = self.extract_structured_data(raw_text)
        return {
            "extracted_text": raw_text,
            "structured_data": structured,
        }


ocr_service = OCRService()
