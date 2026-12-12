import os
from functools import lru_cache
from dotenv import load_dotenv

load_dotenv()

import jwt
from fastapi import APIRouter, HTTPException, Request

CLERK_BACKEND_API = "https://api.clerk.com/v1"

clerk_router = APIRouter(prefix="/api")


def _publishable_key() -> str:
    return os.environ.get("CLERK_PUBLISHABLE_KEY", "")


def _secret_key() -> str:
    return os.environ.get("CLERK_SECRET_KEY", "")


@clerk_router.get("/clerk/config")
def clerk_config():
    """Provide the public Clerk configuration to the frontend."""
    key = _publishable_key()

    return {
        "enabled": bool(key and _secret_key()),
        "publishable_key": key,
        "proxy_url": "",
    }


@lru_cache(maxsize=1)
def _jwks_client(secret_key: str) -> jwt.PyJWKClient:
    """Cache Clerk's public signing keys."""
    return jwt.PyJWKClient(
        f"{CLERK_BACKEND_API}/jwks",
        headers={
            "Authorization": f"Bearer {secret_key}",
            "User-Agent": "YatraSmart-Clerk-Auth",
        },
        lifespan=3600,
        timeout=10,
    )


def verify_session_token(token: str) -> dict:
    """Verify a Clerk session JWT and return its claims."""
    try:
        secret = _secret_key()

        if not secret:
            raise HTTPException(
                status_code=503,
                detail="Clerk is not configured",
            )

        key = _jwks_client(secret).get_signing_key_from_jwt(token).key

        return jwt.decode(
            token,
            key=key,
            algorithms=["RS256"],
            leeway=5,
        )

    except jwt.PyJWTError:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired session",
        )


def require_user(request: Request) -> dict:
    """Authenticate a user through a Clerk Bearer token or session cookie."""

    if not _secret_key() or not _publishable_key():
        raise HTTPException(
            status_code=503,
            detail="Clerk is not configured",
        )

    auth = request.headers.get("authorization", "")

    token = (
        auth[7:]
        if auth.lower().startswith("bearer ")
        else request.cookies.get("__session", "")
    )

    if not token:
        raise HTTPException(
            status_code=401,
            detail="Not signed in",
        )

    claims = verify_session_token(token)

    user_id = claims.get("sub")

    if not user_id:
        raise HTTPException(
            status_code=401,
            detail="Invalid session token",
        )

    return {
        "user_id": user_id,
        "session_id": claims.get("sid"),
        "claims": claims,
    }
