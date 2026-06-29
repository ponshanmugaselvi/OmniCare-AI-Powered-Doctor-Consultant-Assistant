import logging
import aiosmtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
from config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


class EmailService:
    async def _send(self, to_email: str, subject: str, html_body: str):
        if not settings.smtp_user or not settings.smtp_pass:
            logger.warning(f"Email not configured. Would send to {to_email}: {subject}")
            return False

        msg = MIMEMultipart("alternative")
        msg["From"] = settings.from_email
        msg["To"] = to_email
        msg["Subject"] = subject
        msg.attach(MIMEText(html_body, "html"))

        try:
            await aiosmtplib.send(
                msg,
                hostname=settings.smtp_host,
                port=settings.smtp_port,
                start_tls=True,
                username=settings.smtp_user,
                password=settings.smtp_pass,
            )
            logger.info(f"Email sent to {to_email}")
            return True
        except Exception as e:
            logger.error(f"Email send failed: {e}")
            return False

    async def send_appointment_confirmation(
        self,
        to_email: str,
        patient_name: str,
        appointment_date: datetime,
        doctor_name: str = "Available Doctor",
        appointment_id: str = "",
    ):
        subject = "✅ OmniCare — Appointment Confirmed"
        date_str = appointment_date.strftime("%A, %d %B %Y at %I:%M %p")
        html = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0a0f1a; color: #e2e8f0; padding: 32px; border-radius: 12px;">
          <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #22c55e; font-size: 28px;">✅ Appointment Confirmed</h1>
            <p style="color: #94a3b8;">Your OmniCare appointment has been booked</p>
          </div>
          <div style="background: #1e293b; border-radius: 8px; padding: 24px; margin-bottom: 24px;">
            <h2 style="color: #38bdf8; margin-top: 0;">Appointment Details</h2>
            <table style="width: 100%; border-collapse: collapse;">
              <tr><td style="padding: 8px 0; color: #94a3b8;">Patient</td><td style="color: #e2e8f0; font-weight: bold;">{patient_name}</td></tr>
              <tr><td style="padding: 8px 0; color: #94a3b8;">Doctor</td><td style="color: #e2e8f0;">{doctor_name}</td></tr>
              <tr><td style="padding: 8px 0; color: #94a3b8;">Date & Time</td><td style="color: #e2e8f0;">{date_str}</td></tr>
              <tr><td style="padding: 8px 0; color: #94a3b8;">Booking ID</td><td style="color: #e2e8f0; font-family: monospace;">#{appointment_id[:8].upper()}</td></tr>
            </table>
          </div>
          <div style="background: #1e3a2f; border-left: 4px solid #22c55e; padding: 16px; border-radius: 4px; margin-bottom: 24px;">
            <p style="margin: 0; color: #86efac;">📋 Please arrive 10 minutes early and bring any relevant medical records.</p>
          </div>
          <div style="background: #2d1b1b; border-left: 4px solid #f87171; padding: 12px; border-radius: 4px;">
            <p style="margin: 0; font-size: 12px; color: #fca5a5;">⚕️ This AI service does not replace professional medical advice. In case of emergency, call 108 immediately.</p>
          </div>
          <p style="text-align: center; color: #475569; font-size: 12px; margin-top: 24px;">OmniCare Health Assistant · Powered by AI</p>
        </div>
        """
        await self._send(to_email, subject, html)

    async def send_doctor_notification(
        self,
        doctor_email: str,
        patient_name: str,
        urgency: str,
        symptoms_summary: str,
        appointment_date: datetime,
    ):
        emoji_map = {"low": "🟢", "medium": "🟡", "emergency": "🔴"}
        emoji = emoji_map.get(urgency, "🟡")
        subject = f"{emoji} OmniCare — New Patient: {patient_name} [{urgency.upper()}]"
        date_str = appointment_date.strftime("%A, %d %B %Y at %I:%M %p")
        html = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0a0f1a; color: #e2e8f0; padding: 32px; border-radius: 12px;">
          <h1 style="color: #38bdf8;">{emoji} New Patient Consultation</h1>
          <div style="background: #1e293b; padding: 20px; border-radius: 8px;">
            <p><strong>Patient:</strong> {patient_name}</p>
            <p><strong>Urgency:</strong> <span style="color: {'#f87171' if urgency == 'emergency' else '#fbbf24' if urgency == 'medium' else '#4ade80'}">{urgency.upper()}</span></p>
            <p><strong>Appointment:</strong> {date_str}</p>
            <p><strong>Symptoms:</strong> {symptoms_summary}</p>
          </div>
          <p style="text-align: center; color: #475569; font-size: 12px; margin-top: 24px;">OmniCare · Doctor Dashboard</p>
        </div>
        """
        await self._send(doctor_email, subject, html)


email_service = EmailService()
