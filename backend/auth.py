import os
import logging
from typing import Optional

import google.auth.transport.requests
import google.oauth2.id_token

logger = logging.getLogger(__name__)

FIREBASE_PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID", "edulink-social")


def verify_firebase_token(token: str) -> Optional[dict]:
    try:
        request = google.auth.transport.requests.Request()
        decoded = google.oauth2.id_token.verify_firebase_token(
            token, request, audience=FIREBASE_PROJECT_ID
        )
        return decoded
    except Exception as e:
        logger.debug(f"Token verification failed: {e}")
        return None
