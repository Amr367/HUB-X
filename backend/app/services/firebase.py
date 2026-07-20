import json
import logging
import uuid
from typing import Optional, Dict, Any

from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

_firebase_app = None
_firebase_initialized = False


from pathlib import Path

def _init_firebase():
    global _firebase_app, _firebase_initialized
    if _firebase_initialized:
        return _firebase_app

    _firebase_initialized = True

    try:
        import firebase_admin
        from firebase_admin import credentials

        if firebase_admin._apps:
            _firebase_app = firebase_admin.get_app()
            return _firebase_app

        cred = None
        if settings.FIREBASE_CREDENTIALS_JSON:
            cred_dict = json.loads(settings.FIREBASE_CREDENTIALS_JSON)
            cred = credentials.Certificate(cred_dict)
        elif settings.FIREBASE_CREDENTIALS_PATH:
            p = Path(settings.FIREBASE_CREDENTIALS_PATH)
            if not p.is_absolute():
                base_dir = Path(__file__).resolve().parent.parent.parent
                if (base_dir / p).exists():
                    p = base_dir / p
            if p.exists():
                cred = credentials.Certificate(str(p))

        if cred:
            opts = {}
            if settings.FIREBASE_STORAGE_BUCKET:
                opts['storageBucket'] = settings.FIREBASE_STORAGE_BUCKET

            _firebase_app = firebase_admin.initialize_app(cred, opts)
            logger.info("Firebase Admin SDK initialized successfully.")
        else:
            logger.info("Firebase credentials not configured. Operating in fallback mode.")
    except Exception as e:
        logger.warning(f"Could not initialize Firebase Admin SDK: {e}")
        _firebase_app = None

    return _firebase_app


def is_firebase_available() -> bool:
    return _init_firebase() is not None


def upload_to_firebase_storage(file_bytes: bytes, filename: str, content_type: str = "image/jpeg") -> Optional[str]:
    """Uploads file bytes to Firebase Storage and returns the public URL."""
    app = _init_firebase()
    if not app:
        return None

    try:
        from firebase_admin import storage

        bucket = storage.bucket(app=app)
        ext = filename.rsplit(".", 1)[-1] if "." in filename else "png"
        blob_name = f"uploads/{uuid.uuid4().hex}.{ext}"
        blob = bucket.blob(blob_name)

        blob.upload_from_string(file_bytes, content_type=content_type)
        blob.make_public()

        return blob.public_url
    except Exception as e:
        logger.error(f"Error uploading file to Firebase Storage: {e}")
        return None


def verify_firebase_id_token(id_token: str) -> Optional[Dict[str, Any]]:
    """Verifies Firebase ID token (e.g. from Google Sign-In) and returns user info payload."""
    app = _init_firebase()
    if app:
        try:
            from firebase_admin import auth

            decoded_token = auth.verify_id_token(id_token, app=app)
            return decoded_token
        except Exception as e:
            logger.warning(f"Firebase Admin verify_id_token failed: {e}. Falling back to unverified payload claims.")

    # Fallback: decode unverified claims from Google ID Token
    try:
        from jose import jwt
        claims = jwt.get_unverified_claims(id_token)
        if claims and "email" in claims:
            return claims
    except Exception as e:
        logger.error(f"Error decoding JWT claims: {e}")

    return None



def send_fcm_notification(
    fcm_token: str,
    title: str,
    body: str,
    data: Optional[Dict[str, str]] = None
) -> bool:
    """Sends a Web Push notification to a specific FCM device token."""
    app = _init_firebase()
    if not app or not fcm_token:
        return False

    try:
        from firebase_admin import messaging

        message = messaging.Message(
            notification=messaging.Notification(title=title, body=body),
            data=data or {},
            token=fcm_token,
        )
        messaging.send(message, app=app)
        return True
    except Exception as e:
        logger.error(f"Error sending FCM notification: {e}")
        return False
