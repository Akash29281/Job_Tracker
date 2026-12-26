import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from urllib.parse import urlencode

from cryptography.fernet import Fernet

from core.token import SECRET_KEY

GMAIL_READONLY_SCOPE = "https://www.googleapis.com/auth/gmail.readonly"
GOOGLE_REDIRECT_URI = os.getenv(
    "GOOGLE_REDIRECT_URI",
    "http://127.0.0.1:8000/api/email/callback",
)


def _google_client_config():
    client_id = os.getenv("GOOGLE_CLIENT_ID")
    client_secret = os.getenv("GOOGLE_CLIENT_SECRET")
    if not client_id or not client_secret:
        raise RuntimeError(
            "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env."
        )

    return {
        "web": {
            "client_id": client_id,
            "client_secret": client_secret,
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "redirect_uris": [GOOGLE_REDIRECT_URI],
        }
    }


def _make_state(user_id: int) -> str:
    payload = f"{user_id}:{int(time.time())}:{secrets.token_urlsafe(12)}"
    encoded = base64.urlsafe_b64encode(payload.encode()).decode().rstrip("=")
    signature = hmac.new(SECRET_KEY.encode(), encoded.encode(), hashlib.sha256).hexdigest()
    return f"{encoded}.{signature}"


def _read_state(state: str) -> int:
    try:
        encoded, signature = state.split(".", 1)
        expected = hmac.new(
            SECRET_KEY.encode(), encoded.encode(), hashlib.sha256
        ).hexdigest()
        if not hmac.compare_digest(signature, expected):
            raise ValueError("Invalid OAuth state")

        padded = encoded + "=" * (-len(encoded) % 4)
        user_id_text, issued_at_text, _nonce = base64.urlsafe_b64decode(
            padded.encode()
        ).decode().split(":", 2)
        issued_at = int(issued_at_text)
        if time.time() - issued_at > 600 or issued_at > time.time() + 30:
            raise ValueError("Expired OAuth state")
        return int(user_id_text)
    except (ValueError, TypeError, UnicodeDecodeError) as exc:
        raise ValueError("Invalid or expired Gmail connection request") from exc


def create_authorization_url(user_id: int) -> str:
    try:
        from google_auth_oauthlib.flow import Flow
    except ImportError as exc:
        raise RuntimeError(
            "Install backend requirements to enable Gmail connection."
        ) from exc

    state = _make_state(user_id)
    flow = Flow.from_client_config(
        _google_client_config(),
        scopes=[GMAIL_READONLY_SCOPE],
        state=state,
    )
    flow.redirect_uri = GOOGLE_REDIRECT_URI
    authorization_url, _ = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent",
    )
    return authorization_url


def exchange_authorization_code(authorization_response: str, state: str):
    try:
        from google_auth_oauthlib.flow import Flow
        from googleapiclient.discovery import build
    except ImportError as exc:
        raise RuntimeError(
            "Install backend requirements to enable Gmail connection."
        ) from exc

    flow = Flow.from_client_config(
        _google_client_config(),
        scopes=[GMAIL_READONLY_SCOPE],
        state=state,
    )
    flow.redirect_uri = GOOGLE_REDIRECT_URI
    flow.fetch_token(authorization_response=authorization_response)

    credentials = flow.credentials
    gmail = build("gmail", "v1", credentials=credentials, cache_discovery=False)
    profile = gmail.users().getProfile(userId="me").execute()
    return profile["emailAddress"], credentials.to_json()


def encrypt_credentials(credentials_json: str) -> str:
    key = os.getenv("EMAIL_TOKEN_ENCRYPTION_KEY")
    if not key:
        raise RuntimeError(
            "Set EMAIL_TOKEN_ENCRYPTION_KEY in backend/.env."
        )
    return Fernet(key.encode()).encrypt(credentials_json.encode()).decode()


def decrypt_credentials(encrypted_credentials: str) -> dict:
    key = os.getenv("EMAIL_TOKEN_ENCRYPTION_KEY")
    if not key:
        raise RuntimeError(
            "Set EMAIL_TOKEN_ENCRYPTION_KEY in backend/.env."
        )
    decrypted = Fernet(key.encode()).decrypt(encrypted_credentials.encode())
    return json.loads(decrypted.decode())


def frontend_email_redirect(**params) -> str:
    frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    return f"{frontend_url}/?{urlencode(params)}"
