# Aadhaar OCR Image Integration Test Playbook

## Endpoint
`POST /api/devotees/mock-ocr` (kept name for compatibility, now uses real Gemini Vision when EMERGENT_LLM_KEY is set)

Multipart form-data: `file` = image (JPEG / PNG / WEBP only).

## Rules
- Accepted formats: JPEG, PNG, WEBP only.
- Do not use SVG, BMP, HEIC, GIF, or other formats.
- Do not upload blank, solid-color, or uniform-variance images.
- Every test image must contain real visual features (edges, textures, text).
- Resize images to reasonable bounds (< 2 MB).
- For GIF / APNG / animated WEBP, extract the first frame first.
- After any transcoding, re-detect the MIME type — a `.jpg` file with PNG bytes is invalid.

## Expected Response Shape
```json
{
  "aadhaar_name": "Ravi Kumar",
  "aadhaar_no": "1234-5678-9012",
  "dob": "01/01/1990",   // optional
  "confidence": 0.9,
  "note": "Extracted via Gemini Vision"
}
```

If OCR fails or the image is unreadable, expect HTTP 400 with `detail`.
