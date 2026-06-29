import logging
from fastapi import APIRouter, Request, HTTPException
from models import LoginRequest, TokenResponse, UserCreate
from middleware.auth import create_access_token
from middleware.rate_limit import limiter
from database import get_supabase
import hashlib, secrets

router = APIRouter(prefix="/auth", tags=["Auth"])
logger = logging.getLogger(__name__)

# Demo credentials for hackathon (replace with Supabase Auth in production)
DEMO_USERS = {
    "patient@omnicare.health": {"password_hash": hashlib.sha256(b"patient123").hexdigest(), "role": "patient", "name": "Demo Patient"},
    "doctor@omnicare.health": {"password_hash": hashlib.sha256(b"doctor123").hexdigest(), "role": "doctor", "name": "Dr. Demo"},
    "admin@omnicare.health": {"password_hash": hashlib.sha256(b"admin123").hexdigest(), "role": "admin", "name": "Admin"},
}


@router.post("/login", response_model=TokenResponse)
@limiter.limit("5/minute")
async def login(request: Request, body: LoginRequest):
    user = DEMO_USERS.get(body.email)
    if not user:
        raise HTTPException(401, "Invalid credentials")

    pw_hash = hashlib.sha256(body.password.encode()).hexdigest()
    if pw_hash != user["password_hash"]:
        raise HTTPException(401, "Invalid credentials")

    token = create_access_token({
        "sub": body.email,
        "role": user["role"],
        "name": user["name"],
    })
    return TokenResponse(access_token=token, role=user["role"])


@router.post("/register")
@limiter.limit("3/minute")
async def register(request: Request, body: UserCreate):
    """Register a new patient account."""
    db = get_supabase()
    if db:
        try:
            result = db.auth.sign_up({"email": body.email, "password": body.password})
            return {"message": "Registration successful", "user_id": result.user.id if result.user else None}
        except Exception as e:
            raise HTTPException(400, f"Registration failed: {str(e)}")
    # Demo fallback
    return {"message": "Registration received (demo mode)", "email": body.email}


@router.get("/me")
async def get_me(request: Request):
    """Get current user info from token."""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        raise HTTPException(401, "Not authenticated")
    from middleware.auth import decode_token
    try:
        user = decode_token(auth_header.split(" ")[1])
        return user
    except Exception:
        raise HTTPException(401, "Invalid token")
