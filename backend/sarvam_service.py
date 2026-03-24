import os
import httpx
import logging

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY", "")
SARVAM_BASE_URL = "https://api.sarvam.ai"

logger = logging.getLogger(__name__)

# All languages supported by Sarvam AI
LANGUAGE_NAMES = {
    "hi-IN": "Hindi",
    "bn-IN": "Bengali",
    "kn-IN": "Kannada",
    "ml-IN": "Malayalam",
    "mr-IN": "Marathi",
    "od-IN": "Odia",
    "pa-IN": "Punjabi",
    "ta-IN": "Tamil",
    "te-IN": "Telugu",
    "gu-IN": "Gujarati",
    "en-IN": "English",
    "en-US": "English",
    "en": "English",
}

ENGLISH_CODES = {"en-IN", "en-US", "en"}


def speech_to_text(audio_bytes: bytes, filename: str = "audio.webm") -> dict:
    """
    Step 1: Convert spoken audio to text using Sarvam AI.
    Also auto-detects the spoken language.
    Supports: Hindi, Tamil, Telugu, Bengali, Kannada, Malayalam,
              Marathi, Gujarati, Punjabi, Odia, English.
    """
    try:
        headers = {"api-subscription-key": SARVAM_API_KEY}

        # Determine MIME type based on filename extension
        ext = filename.rsplit(".", 1)[-1].lower()
        mime_map = {
            "webm": "audio/webm",
            "wav": "audio/wav",
            "mp3": "audio/mpeg",
            "ogg": "audio/ogg",
            "mp4": "audio/mp4",
        }
        mime_type = mime_map.get(ext, "audio/webm")

        files = {"file": (filename, audio_bytes, mime_type)}
        data = {"model": "saarika:v2.5", "with_timestamps": "false"}

        logger.info(f"Sending audio to Sarvam STT | size={len(audio_bytes)} bytes | format={mime_type}")

        response = httpx.post(
            f"{SARVAM_BASE_URL}/speech-to-text",
            headers=headers,
            files=files,
            data=data,
            timeout=30,
        )
        response.raise_for_status()
        result = response.json()

        language_code = result.get("language_code", "en-IN")
        transcript = result.get("transcript", "").strip()

        logger.info(f"STT result | language={language_code} | transcript='{transcript}'")

        return {
            "transcript": transcript,
            "language_code": language_code,
            "language_name": LANGUAGE_NAMES.get(language_code, language_code),
        }

    except httpx.HTTPStatusError as e:
        logger.error(f"Sarvam STT HTTP error {e.response.status_code}: {e.response.text}")
        raise RuntimeError(f"Speech-to-text failed: {e.response.text}")
    except Exception as e:
        logger.error(f"Sarvam STT error: {e}")
        raise RuntimeError(f"Speech-to-text error: {str(e)}")


def translate_to_english(text: str, source_language_code: str) -> str:
    """
    Step 2: Translate non-English text to English using Sarvam AI.
    Skips translation if the detected language is already English.
    """
    if source_language_code in ENGLISH_CODES:
        logger.info("Language is English — skipping translation.")
        return text

    try:
        headers = {
            "api-subscription-key": SARVAM_API_KEY,
            "Content-Type": "application/json",
        }
        payload = {
            "input": text,
            "source_language_code": source_language_code,
            "target_language_code": "en-IN",
            "speaker_gender": "Male",
            "mode": "formal",
            "model": "mayura:v1",
            "enable_preprocessing": True,
        }

        logger.info(f"Translating '{text}' from {source_language_code} to English")

        response = httpx.post(
            f"{SARVAM_BASE_URL}/translate",
            headers=headers,
            json=payload,
            timeout=30,
        )
        response.raise_for_status()
        result = response.json()

        translated = result.get("translated_text", text).strip()
        logger.info(f"Translation result: '{translated}'")
        return translated

    except httpx.HTTPStatusError as e:
        logger.error(f"Sarvam Translate HTTP error {e.response.status_code}: {e.response.text}")
        return text  # Fall back to original text
    except Exception as e:
        logger.error(f"Sarvam Translate error: {e}")
        return text  # Fall back to original text


def process_voice_input(audio_bytes: bytes, filename: str = "audio.webm") -> dict:
    """
    Full voice pipeline:
      Audio → Sarvam STT (transcribe + detect language)
            → Sarvam Translate (→ English if needed)
            → Returns English text ready for Groq agents

    Returns:
        {
            "english_text": str,       # Final English text for Groq
            "original_text": str,      # Raw transcript in user's language
            "language_code": str,      # e.g. "hi-IN"
            "language_name": str,      # e.g. "Hindi"
            "was_translated": bool     # Whether translation happened
        }
    """
    # Step 1: Speech → Text (with language detection)
    stt_result = speech_to_text(audio_bytes, filename)
    original_text = stt_result["transcript"]
    language_code = stt_result["language_code"]
    language_name = stt_result["language_name"]

    if not original_text:
        raise RuntimeError("No speech detected in the audio. Please try speaking clearly.")

    # Step 2: Translate to English if needed
    english_text = translate_to_english(original_text, language_code)
    was_translated = language_code not in ENGLISH_CODES

    return {
        "english_text": english_text,
        "original_text": original_text,
        "language_code": language_code,
        "language_name": language_name,
        "was_translated": was_translated,
    }


def translate_from_english(text: str, target_language_code: str) -> str:
    """
    Translate an English response back to the user's language.
    Skips translation if the target is English.
    """
    if target_language_code in ENGLISH_CODES:
        return text

    try:
        headers = {
            "api-subscription-key": SARVAM_API_KEY,
            "Content-Type": "application/json",
        }
        payload = {
            "input": text,
            "source_language_code": "en-IN",
            "target_language_code": target_language_code,
            "speaker_gender": "Male",
            "mode": "formal",
            "model": "mayura:v1",
            "enable_preprocessing": True,
        }

        logger.info(f"Translating response to {target_language_code}")

        response = httpx.post(
            f"{SARVAM_BASE_URL}/translate",
            headers=headers,
            json=payload,
            timeout=30,
        )
        response.raise_for_status()
        result = response.json()

        translated = result.get("translated_text", text).strip()
        logger.info(f"Response translated to {target_language_code}")
        return translated

    except httpx.HTTPStatusError as e:
        logger.error(f"Sarvam Translate (response) HTTP error {e.response.status_code}: {e.response.text}")
        return text  # Fall back to English
    except Exception as e:
        logger.error(f"Sarvam Translate (response) error: {e}")
        return text  # Fall back to English
