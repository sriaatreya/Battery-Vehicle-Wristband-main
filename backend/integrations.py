"""
Pluggable integrations. When credentials are present in env, real APIs are used.
Otherwise a mock implementation is used that logs to MongoDB for the demo.
"""
import os
import logging
import base64
import io
import json
from typing import Optional
from datetime import datetime, timezone

from database import db

logger = logging.getLogger("integrations")


# ---------------- WhatsApp (Twilio) ----------------
class WhatsAppService:
    def __init__(self):
        self.sid = os.environ.get("TWILIO_ACCOUNT_SID")
        self.token = os.environ.get("TWILIO_AUTH_TOKEN")
        self.from_ = os.environ.get("TWILIO_WHATSAPP_FROM")
        self.enabled = bool(self.sid and self.token and self.from_)
        self._client = None
        if self.enabled:
            try:
                from twilio.rest import Client
                self._client = Client(self.sid, self.token)
            except Exception as e:
                logger.error(f"Twilio init failed: {e}")
                self.enabled = False

    async def send(self, mobile: str, message: str, meta: Optional[dict] = None) -> dict:
        # Normalize to E.164 (assume India +91 if 10 digits)
        to = mobile.strip()
        if to.isdigit() and len(to) == 10:
            to = f"+91{to}"
        elif not to.startswith("+"):
            to = f"+{to}"

        status = "MOCK"
        provider_sid = None
        error = None
        if self.enabled and self._client:
            try:
                msg = self._client.messages.create(
                    from_=f"whatsapp:{self.from_}",
                    to=f"whatsapp:{to}",
                    body=message,
                )
                status = f"SENT ({msg.status})"
                provider_sid = msg.sid
            except Exception as e:
                error = str(e)
                status = f"FAILED ({error[:80]})"
                logger.warning(f"Twilio send failed: {e}")

        doc = {
            "to": to,
            "message": message,
            "meta": meta or {},
            "status": status,
            "provider": "twilio" if self.enabled else "mock",
            "provider_sid": provider_sid,
            "error": error,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        await db.whatsapp_log.insert_one(dict(doc))
        return doc


# ---------------- Payment (Razorpay) ----------------
class PaymentService:
    def __init__(self):
        self.key_id = os.environ.get("RAZORPAY_KEY_ID")
        self.key_secret = os.environ.get("RAZORPAY_KEY_SECRET")
        self.enabled = bool(self.key_id and self.key_secret)
        self._client = None
        if self.enabled:
            try:
                import razorpay
                self._client = razorpay.Client(auth=(self.key_id, self.key_secret))
            except Exception as e:
                logger.error(f"Razorpay init failed: {e}")
                self.enabled = False

    def create_order(self, amount_inr: float, receipt: str) -> dict:
        amount_paise = int(round(amount_inr * 100))
        if self.enabled and self._client:
            try:
                order = self._client.order.create({
                    "amount": amount_paise,
                    "currency": "INR",
                    "receipt": receipt[:40],
                    "payment_capture": 1,
                })
                return {
                    "provider": "razorpay",
                    "order_id": order["id"],
                    "amount": amount_paise,
                    "currency": "INR",
                    "key_id": self.key_id,
                    "mock": False,
                }
            except Exception as e:
                logger.warning(f"Razorpay order create failed: {e}")
        # Mock order
        return {
            "provider": "mock",
            "order_id": f"mock_order_{receipt}",
            "amount": amount_paise,
            "currency": "INR",
            "key_id": None,
            "mock": True,
        }

    def verify_signature(self, order_id: str, payment_id: str, signature: str) -> bool:
        if self.enabled and self._client:
            try:
                self._client.utility.verify_payment_signature({
                    "razorpay_order_id": order_id,
                    "razorpay_payment_id": payment_id,
                    "razorpay_signature": signature,
                })
                return True
            except Exception as e:
                logger.warning(f"Razorpay verify failed: {e}")
                return False
        # Mock: accept anything for demo — log warning so prod misconfig is loud
        logger.warning("PaymentService.verify_signature: MOCK MODE ACTIVE — set RAZORPAY_KEY_ID/SECRET for real verification")
        return True


# ---------------- Aadhaar OCR (Gemini Vision) ----------------
class AadhaarOcrService:
    def __init__(self):
        self.key = os.environ.get("EMERGENT_LLM_KEY")
        self.enabled = bool(self.key)

    async def extract(self, image_bytes: bytes, mime_type: str) -> dict:
        if not self.enabled:
            return {"aadhaar_name": "Demo User", "aadhaar_no": "XXXX-XXXX-0000", "confidence": 0.5, "note": "Mock (no LLM key)"}

        # Validate mime
        if mime_type not in ("image/jpeg", "image/png", "image/webp"):
            return {"error": "Unsupported image format. Use JPEG/PNG/WEBP.", "aadhaar_name": "", "aadhaar_no": ""}

        # Guard against oversized uploads before base64 (Gemini has payload limits)
        MAX_BYTES = 5 * 1024 * 1024
        if len(image_bytes) > MAX_BYTES:
            return {"error": f"Image too large ({len(image_bytes)} bytes). Max {MAX_BYTES}.", "aadhaar_name": "", "aadhaar_no": ""}

        try:
            from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

            b64 = base64.b64encode(image_bytes).decode("utf-8")

            chat = LlmChat(
                api_key=self.key,
                session_id=f"aadhaar-ocr-{datetime.now(timezone.utc).timestamp()}",
                system_message=(
                    "You are an OCR extractor for Indian Aadhaar cards. "
                    "Look at the image and extract the person's Name and 12-digit Aadhaar number. "
                    "Respond STRICTLY as compact JSON with keys: aadhaar_name (string), "
                    "aadhaar_no (string formatted XXXX-XXXX-XXXX), dob (string, YYYY-MM-DD or DD/MM/YYYY if visible else empty), "
                    "gender (Male/Female/Other or empty), confidence (float 0-1). "
                    "If the image is not an Aadhaar card, return {\"error\":\"not_aadhaar\",\"aadhaar_name\":\"\",\"aadhaar_no\":\"\",\"confidence\":0}. "
                    "Do NOT include markdown fences, only the JSON object."
                ),
            ).with_model("gemini", "gemini-2.5-flash")

            resp = await chat.send_message(UserMessage(
                text="Extract Aadhaar details from this image and return JSON only.",
                file_contents=[ImageContent(image_base64=b64)],
            ))

            text = str(resp).strip()
            # Strip markdown fences if any
            if text.startswith("```"):
                text = text.strip("`")
                if text.startswith("json"):
                    text = text[4:].strip()
                text = text.strip("`").strip()

            try:
                data = json.loads(text)
            except Exception:
                # Fallback: try to extract JSON block
                import re
                m = re.search(r"\{.*\}", text, re.DOTALL)
                if m:
                    data = json.loads(m.group(0))
                else:
                    return {"error": "Could not parse OCR response", "raw": text[:200], "aadhaar_name": "", "aadhaar_no": ""}

            data.setdefault("aadhaar_name", "")
            data.setdefault("aadhaar_no", "")
            data.setdefault("confidence", 0.9)
            data["provider"] = "gemini-2.5-flash"
            return data
        except Exception as e:
            logger.exception("Aadhaar OCR error")
            return {"error": str(e), "aadhaar_name": "", "aadhaar_no": "", "confidence": 0}


# Singletons
whatsapp = WhatsAppService()
payment = PaymentService()
aadhaar_ocr = AadhaarOcrService()


def integration_status() -> dict:
    return {
        "whatsapp": {"provider": "twilio" if whatsapp.enabled else "mock", "enabled": whatsapp.enabled},
        "payment": {"provider": "razorpay" if payment.enabled else "mock", "enabled": payment.enabled},
        "aadhaar_ocr": {"provider": "gemini-2.5-flash" if aadhaar_ocr.enabled else "mock", "enabled": aadhaar_ocr.enabled},
    }
