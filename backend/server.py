from fastapi import FastAPI, APIRouter, HTTPException, Depends, WebSocket, WebSocketDisconnect, status, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr, field_validator
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import socketio
import asyncio
from jose import JWTError, jwt
from passlib.context import CryptContext
import random
import string
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail
import re
from geopy.distance import geodesic

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Configuration
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# SendGrid setup
SENDGRID_API_KEY = os.environ.get('SENDGRID_API_KEY')
SENDGRID_FROM_EMAIL = os.environ.get('SENDGRID_FROM_EMAIL', 'noreply@yourapp.com')

# Create FastAPI app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Socket.IO setup
sio = socketio.AsyncServer(
    async_mode='asgi',
    cors_allowed_origins='*',
    logger=True,
    engineio_logger=True
)
socket_app = socketio.ASGIApp(sio, app)

# Store active connections
active_connections: Dict[str, str] = {}  # user_id -> sid

# Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ============ MODELS ============

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    age: int
    gender: str
    email: EmailStr
    password_hash: str
    username: Optional[str] = None
    bio: Optional[str] = None
    profile_picture: Optional[str] = None
    location: Optional[Dict[str, float]] = None  # {"lat": float, "lng": float}
    is_verified: bool = False
    is_online: bool = False
    last_seen: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SignupRequest(BaseModel):
    name: str
    age: int
    gender: str
    email: EmailStr
    password: str
    location: Optional[Dict[str, float]] = None

    @field_validator('age')
    def age_must_be_above_20(cls, v):
        if v <= 20:
            raise ValueError('Age must be greater than 20')
        return v

    @field_validator('password')
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError('Password must be at least 8 characters long')
        if not re.search(r'[A-Z]', v):
            raise ValueError('Password must contain at least one uppercase letter')
        if not re.search(r'[a-z]', v):
            raise ValueError('Password must contain at least one lowercase letter')
        if not re.search(r'[0-9]', v):
            raise ValueError('Password must contain at least one digit')
        return v

class OTP(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    otp: str
    purpose: str  # "verification" or "password_reset"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    expires_at: datetime
    is_used: bool = False

class CompleteProfileRequest(BaseModel):
    username: str
    bio: Optional[str] = None
    profile_picture: Optional[str] = None

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp: str
    new_password: str

    @field_validator('new_password')
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError('Password must be at least 8 characters long')
        if not re.search(r'[A-Z]', v):
            raise ValueError('Password must contain at least one uppercase letter')
        if not re.search(r'[a-z]', v):
            raise ValueError('Password must contain at least one lowercase letter')
        if not re.search(r'[0-9]', v):
            raise ValueError('Password must contain at least one digit')
        return v

class FriendRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    from_user_id: str
    to_user_id: str
    status: str = "pending"  # pending, accepted, rejected
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: Optional[datetime] = None

class Message(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    from_user_id: str
    to_user_id: str
    content: str
    status: str = "sent"  # sent, delivered, read
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CallLog(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    caller_id: str
    receiver_id: str
    status: str  # ringing, answered, missed, rejected
    duration: Optional[int] = None  # in seconds
    started_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    ended_at: Optional[datetime] = None

class Notification(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    type: str  # friend_request, friend_accepted, friend_rejected, message, call
    content: str
    data: Optional[Dict[str, Any]] = None
    is_seen: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============ HELPER FUNCTIONS ============

def generate_otp() -> str:
    return ''.join(random.choices(string.digits, k=6))

async def send_email(to_email: str, subject: str, content: str):
    """Send email via SendGrid"""
    try:
        message = Mail(
            from_email=SENDGRID_FROM_EMAIL,
            to_emails=to_email,
            subject=subject,
            html_content=content
        )
        sg = SendGridAPIClient(SENDGRID_API_KEY)
        response = sg.send(message)
        logger.info(f"Email sent to {to_email}, status code: {response.status_code}")
        return True
    except Exception as e:
        logger.error(f"Error sending email to {to_email}: {str(e)}")
        return False

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        return user_id
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")

async def create_notification(user_id: str, notif_type: str, content: str, data: Optional[Dict] = None):
    notification = Notification(
        user_id=user_id,
        type=notif_type,
        content=content,
        data=data
    )
    doc = notification.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.notifications.insert_one(doc)
    
    # Send via socket if user is online
    if user_id in active_connections:
        await sio.emit('new_notification', doc, room=active_connections[user_id])

# ============ AUTH ROUTES ============

@api_router.post("/auth/signup")
async def signup(request: SignupRequest):
    # Check if email already exists
    existing_user = await db.users.find_one({"email": request.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Hash password
    password_hash = pwd_context.hash(request.password)
    
    # Create user
    user = User(
        name=request.name,
        age=request.age,
        gender=request.gender,
        email=request.email,
        password_hash=password_hash,
        location=request.location
    )
    
    user_doc = user.model_dump()
    user_doc['created_at'] = user_doc['created_at'].isoformat()
    if user_doc['last_seen']:
        user_doc['last_seen'] = user_doc['last_seen'].isoformat()
    
    await db.users.insert_one(user_doc)
    
    # Generate and send OTP
    otp_code = generate_otp()
    otp = OTP(
        email=request.email,
        otp=otp_code,
        purpose="verification",
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=10)
    )
    
    otp_doc = otp.model_dump()
    otp_doc['created_at'] = otp_doc['created_at'].isoformat()
    otp_doc['expires_at'] = otp_doc['expires_at'].isoformat()
    
    await db.otps.insert_one(otp_doc)
    
    # Send OTP email
    await send_email(
        request.email,
        "Verify Your Account",
        f"<p>Your OTP code is: <strong>{otp_code}</strong></p><p>This code will expire in 10 minutes.</p>"
    )
    
    return {"message": "Signup successful. Please check your email for OTP.", "email": request.email}

@api_router.post("/auth/verify-otp")
async def verify_otp(email: EmailStr, otp: str):
    # Find OTP
    otp_doc = await db.otps.find_one({
        "email": email,
        "otp": otp,
        "purpose": "verification",
        "is_used": False
    })
    
    if not otp_doc:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")
    
    # Check expiration
    expires_at = datetime.fromisoformat(otp_doc['expires_at'])
    if datetime.now(timezone.utc) > expires_at:
        raise HTTPException(status_code=400, detail="OTP has expired")
    
    # Mark OTP as used
    await db.otps.update_one({"id": otp_doc['id']}, {"$set": {"is_used": True}})
    
    # Mark user as verified
    await db.users.update_one({"email": email}, {"$set": {"is_verified": True}})
    
    # Get user and generate token
    user = await db.users.find_one({"email": email})
    token = create_access_token({"sub": user['id']})
    
    return {"message": "Email verified successfully", "token": token, "user_id": user['id']}

@api_router.post("/auth/resend-otp")
async def resend_otp(email: EmailStr, purpose: str = "verification"):
    # Check if user exists
    user = await db.users.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Generate new OTP
    otp_code = generate_otp()
    otp = OTP(
        email=email,
        otp=otp_code,
        purpose=purpose,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=10)
    )
    
    otp_doc = otp.model_dump()
    otp_doc['created_at'] = otp_doc['created_at'].isoformat()
    otp_doc['expires_at'] = otp_doc['expires_at'].isoformat()
    
    await db.otps.insert_one(otp_doc)
    
    # Send OTP email
    subject = "Verify Your Account" if purpose == "verification" else "Reset Your Password"
    await send_email(
        email,
        subject,
        f"<p>Your OTP code is: <strong>{otp_code}</strong></p><p>This code will expire in 10 minutes.</p>"
    )
    
    return {"message": "OTP sent successfully"}

@api_router.post("/auth/complete-profile")
async def complete_profile(request: CompleteProfileRequest, user_id: str = Depends(get_current_user)):
    # Check if username is taken
    existing = await db.users.find_one({"username": request.username, "id": {"$ne": user_id}})
    if existing:
        raise HTTPException(status_code=400, detail="Username already taken")
    
    # Update user profile
    await db.users.update_one(
        {"id": user_id},
        {"$set": {
            "username": request.username,
            "bio": request.bio,
            "profile_picture": request.profile_picture
        }}
    )
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    return {"message": "Profile completed successfully", "user": user}

@api_router.post("/auth/login")
async def login(request: LoginRequest):
    # Find user
    user = await db.users.find_one({"email": request.email})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Verify password
    if not pwd_context.verify(request.password, user['password_hash']):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Check if verified
    if not user.get('is_verified', False):
        raise HTTPException(status_code=403, detail="Please verify your email first")
    
    # Generate token
    token = create_access_token({"sub": user['id']})
    
    # Remove sensitive data
    user.pop('password_hash', None)
    user.pop('_id', None)
    
    return {"token": token, "user": user}

@api_router.post("/auth/forgot-password")
async def forgot_password(request: ForgotPasswordRequest):
    # Check if user exists
    user = await db.users.find_one({"email": request.email})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Generate OTP
    otp_code = generate_otp()
    otp = OTP(
        email=request.email,
        otp=otp_code,
        purpose="password_reset",
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=10)
    )
    
    otp_doc = otp.model_dump()
    otp_doc['created_at'] = otp_doc['created_at'].isoformat()
    otp_doc['expires_at'] = otp_doc['expires_at'].isoformat()
    
    await db.otps.insert_one(otp_doc)
    
    # Send OTP email
    await send_email(
        request.email,
        "Reset Your Password",
        f"<p>Your OTP code is: <strong>{otp_code}</strong></p><p>This code will expire in 10 minutes.</p>"
    )
    
    return {"message": "OTP sent to your email"}

@api_router.post("/auth/reset-password")
async def reset_password(request: ResetPasswordRequest):
    # Verify OTP
    otp_doc = await db.otps.find_one({
        "email": request.email,
        "otp": request.otp,
        "purpose": "password_reset",
        "is_used": False
    })
    
    if not otp_doc:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")
    
    # Check expiration
    expires_at = datetime.fromisoformat(otp_doc['expires_at'])
    if datetime.now(timezone.utc) > expires_at:
        raise HTTPException(status_code=400, detail="OTP has expired")
    
    # Mark OTP as used
    await db.otps.update_one({"id": otp_doc['id']}, {"$set": {"is_used": True}})
    
    # Update password
    password_hash = pwd_context.hash(request.new_password)
    await db.users.update_one({"email": request.email}, {"$set": {"password_hash": password_hash}})
    
    return {"message": "Password reset successfully"}

# ============ USER ROUTES ============

@api_router.get("/users/me")
async def get_current_user_profile(user_id: str = Depends(get_current_user)):
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

@api_router.get("/users/suggestions")
async def get_user_suggestions(
    user_id: str = Depends(get_current_user),
    radius_km: int = Query(default=50, ge=1, le=500),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100)
):
    current_user = await db.users.find_one({"id": user_id})
    if not current_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    skip = (page - 1) * limit
    
    # Get friends to exclude
    friends = await db.friends.find(
        {"$or": [{"user1_id": user_id}, {"user2_id": user_id}]}
    ).to_list(None)
    
    friend_ids = set()
    for friend in friends:
        friend_ids.add(friend['user1_id'])
        friend_ids.add(friend['user2_id'])
    friend_ids.discard(user_id)
    
    # Basic filters
    query = {
        "id": {"$ne": user_id, "$nin": list(friend_ids)},
        "is_verified": True
    }
    
    # Get all potential matches
    all_users = await db.users.find(query, {"_id": 0, "password_hash": 0}).to_list(None)
    
    # Filter by location if available
    if current_user.get('location'):
        user_location = (current_user['location']['lat'], current_user['location']['lng'])
        filtered_users = []
        for user in all_users:
            if user.get('location'):
                user_loc = (user['location']['lat'], user['location']['lng'])
                distance = geodesic(user_location, user_loc).kilometers
                if distance <= radius_km:
                    user['distance_km'] = round(distance, 2)
                    filtered_users.append(user)
        all_users = filtered_users
    
    # Pagination
    total = len(all_users)
    users = all_users[skip:skip + limit]
    
    return {
        "users": users,
        "page": page,
        "limit": limit,
        "total": total,
        "has_more": skip + limit < total
    }

@api_router.get("/users/search")
async def search_users(
    q: str = Query(..., min_length=1),
    user_id: str = Depends(get_current_user),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100)
):
    skip = (page - 1) * limit
    
    # Search by username, name, or bio
    query = {
        "id": {"$ne": user_id},
        "is_verified": True,
        "$or": [
            {"username": {"$regex": q, "$options": "i"}},
            {"name": {"$regex": q, "$options": "i"}},
            {"bio": {"$regex": q, "$options": "i"}}
        ]
    }
    
    total = await db.users.count_documents(query)
    users = await db.users.find(query, {"_id": 0, "password_hash": 0}).skip(skip).limit(limit).to_list(limit)
    
    return {
        "users": users,
        "page": page,
        "limit": limit,
        "total": total,
        "has_more": skip + limit < total
    }

@api_router.get("/users/{target_user_id}")
async def get_user_profile(target_user_id: str, user_id: str = Depends(get_current_user)):
    user = await db.users.find_one({"id": target_user_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

# ============ FRIEND ROUTES ============

@api_router.post("/friends/request")
async def send_friend_request(to_user_id: str, user_id: str = Depends(get_current_user)):
    if to_user_id == user_id:
        raise HTTPException(status_code=400, detail="Cannot send friend request to yourself")
    
    # Check if already friends
    existing_friendship = await db.friends.find_one({
        "$or": [
            {"user1_id": user_id, "user2_id": to_user_id},
            {"user1_id": to_user_id, "user2_id": user_id}
        ]
    })
    if existing_friendship:
        raise HTTPException(status_code=400, detail="Already friends")
    
    # Check if request already exists
    existing_request = await db.friend_requests.find_one({
        "from_user_id": user_id,
        "to_user_id": to_user_id,
        "status": "pending"
    })
    if existing_request:
        raise HTTPException(status_code=400, detail="Friend request already sent")
    
    # Create friend request
    friend_request = FriendRequest(
        from_user_id=user_id,
        to_user_id=to_user_id
    )
    
    doc = friend_request.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    if doc['updated_at']:
        doc['updated_at'] = doc['updated_at'].isoformat()
    
    await db.friend_requests.insert_one(doc)
    
    # Create notification
    sender = await db.users.find_one({"id": user_id})
    await create_notification(
        to_user_id,
        "friend_request",
        f"{sender['name']} sent you a friend request",
        {"request_id": friend_request.id, "from_user_id": user_id}
    )
    
    return {"message": "Friend request sent", "request_id": friend_request.id}

@api_router.put("/friends/request/{request_id}/accept")
async def accept_friend_request(request_id: str, user_id: str = Depends(get_current_user)):
    # Find request
    request = await db.friend_requests.find_one({"id": request_id, "to_user_id": user_id, "status": "pending"})
    if not request:
        raise HTTPException(status_code=404, detail="Friend request not found")
    
    # Update request status
    await db.friend_requests.update_one(
        {"id": request_id},
        {"$set": {"status": "accepted", "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    # Create friendship
    friendship = {
        "id": str(uuid.uuid4()),
        "user1_id": request['from_user_id'],
        "user2_id": user_id,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.friends.insert_one(friendship)
    
    # Notify sender
    receiver = await db.users.find_one({"id": user_id})
    await create_notification(
        request['from_user_id'],
        "friend_accepted",
        f"{receiver['name']} accepted your friend request",
        {"user_id": user_id}
    )
    
    return {"message": "Friend request accepted"}

@api_router.put("/friends/request/{request_id}/reject")
async def reject_friend_request(request_id: str, user_id: str = Depends(get_current_user)):
    # Find request
    request = await db.friend_requests.find_one({"id": request_id, "to_user_id": user_id, "status": "pending"})
    if not request:
        raise HTTPException(status_code=404, detail="Friend request not found")
    
    # Update request status
    await db.friend_requests.update_one(
        {"id": request_id},
        {"$set": {"status": "rejected", "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    # Notify sender
    receiver = await db.users.find_one({"id": user_id})
    await create_notification(
        request['from_user_id'],
        "friend_rejected",
        f"{receiver['name']} declined your friend request",
        {"user_id": user_id}
    )
    
    return {"message": "Friend request rejected"}

@api_router.get("/friends/requests")
async def get_friend_requests(user_id: str = Depends(get_current_user)):
    requests = await db.friend_requests.find(
        {"to_user_id": user_id, "status": "pending"},
        {"_id": 0}
    ).to_list(None)
    
    # Populate sender info
    for req in requests:
        sender = await db.users.find_one({"id": req['from_user_id']}, {"_id": 0, "password_hash": 0})
        req['sender'] = sender
    
    return {"requests": requests}

@api_router.get("/friends")
async def get_friends(
    user_id: str = Depends(get_current_user),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100)
):
    skip = (page - 1) * limit
    
    # Get friendships
    total = await db.friends.count_documents({
        "$or": [{"user1_id": user_id}, {"user2_id": user_id}]
    })
    
    friendships = await db.friends.find(
        {"$or": [{"user1_id": user_id}, {"user2_id": user_id}]},
        {"_id": 0}
    ).skip(skip).limit(limit).to_list(limit)
    
    # Get friend details
    friends = []
    for friendship in friendships:
        friend_id = friendship['user2_id'] if friendship['user1_id'] == user_id else friendship['user1_id']
        friend = await db.users.find_one({"id": friend_id}, {"_id": 0, "password_hash": 0})
        if friend:
            friends.append(friend)
    
    return {
        "friends": friends,
        "page": page,
        "limit": limit,
        "total": total,
        "has_more": skip + limit < total
    }

# ============ MESSAGE ROUTES ============

@api_router.get("/messages/{friend_id}")
async def get_messages(
    friend_id: str,
    user_id: str = Depends(get_current_user),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100)
):
    skip = (page - 1) * limit
    
    # Verify friendship
    friendship = await db.friends.find_one({
        "$or": [
            {"user1_id": user_id, "user2_id": friend_id},
            {"user1_id": friend_id, "user2_id": user_id}
        ]
    })
    if not friendship:
        raise HTTPException(status_code=403, detail="Not friends with this user")
    
    # Get messages
    total = await db.messages.count_documents({
        "$or": [
            {"from_user_id": user_id, "to_user_id": friend_id},
            {"from_user_id": friend_id, "to_user_id": user_id}
        ]
    })
    
    messages = await db.messages.find(
        {
            "$or": [
                {"from_user_id": user_id, "to_user_id": friend_id},
                {"from_user_id": friend_id, "to_user_id": user_id}
            ]
        },
        {"_id": 0}
    ).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    
    # Reverse to get chronological order
    messages.reverse()
    
    return {
        "messages": messages,
        "page": page,
        "limit": limit,
        "total": total,
        "has_more": skip + limit < total
    }

# ============ CALL ROUTES ============

@api_router.get("/calls/history")
async def get_call_history(
    user_id: str = Depends(get_current_user),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100)
):
    skip = (page - 1) * limit
    
    total = await db.call_logs.count_documents({
        "$or": [{"caller_id": user_id}, {"receiver_id": user_id}]
    })
    
    calls = await db.call_logs.find(
        {"$or": [{"caller_id": user_id}, {"receiver_id": user_id}]},
        {"_id": 0}
    ).sort("started_at", -1).skip(skip).limit(limit).to_list(limit)
    
    # Populate user info
    for call in calls:
        other_user_id = call['receiver_id'] if call['caller_id'] == user_id else call['caller_id']
        other_user = await db.users.find_one({"id": other_user_id}, {"_id": 0, "password_hash": 0})
        call['other_user'] = other_user
    
    return {
        "calls": calls,
        "page": page,
        "limit": limit,
        "total": total,
        "has_more": skip + limit < total
    }

# ============ NOTIFICATION ROUTES ============

@api_router.get("/notifications")
async def get_notifications(
    user_id: str = Depends(get_current_user),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100)
):
    skip = (page - 1) * limit
    
    total = await db.notifications.count_documents({"user_id": user_id})
    notifications = await db.notifications.find(
        {"user_id": user_id},
        {"_id": 0}
    ).sort("created_at", -1).skip(skip).limit(limit).to_list(limit)
    
    return {
        "notifications": notifications,
        "page": page,
        "limit": limit,
        "total": total,
        "has_more": skip + limit < total
    }

@api_router.put("/notifications/{notification_id}/seen")
async def mark_notification_seen(notification_id: str, user_id: str = Depends(get_current_user)):
    await db.notifications.update_one(
        {"id": notification_id, "user_id": user_id},
        {"$set": {"is_seen": True}}
    )
    return {"message": "Notification marked as seen"}

@api_router.put("/notifications/mark-all-seen")
async def mark_all_notifications_seen(user_id: str = Depends(get_current_user)):
    await db.notifications.update_many(
        {"user_id": user_id, "is_seen": False},
        {"$set": {"is_seen": True}}
    )
    return {"message": "All notifications marked as seen"}

# ============ SOCKET.IO EVENTS ============

@sio.event
async def connect(sid, environ):
    logger.info(f"Client connected: {sid}")

@sio.event
async def disconnect(sid):
    logger.info(f"Client disconnected: {sid}")
    # Remove from active connections
    user_id = None
    for uid, socket_id in list(active_connections.items()):
        if socket_id == sid:
            user_id = uid
            del active_connections[uid]
            break
    
    if user_id:
        # Update user status
        await db.users.update_one(
            {"id": user_id},
            {"$set": {"is_online": False, "last_seen": datetime.now(timezone.utc).isoformat()}}
        )
        # Notify friends
        await sio.emit('user_offline', {"user_id": user_id})

@sio.event
async def authenticate(sid, data):
    try:
        token = data.get('token')
        payload = jwt.decode(token, JWT_SECRET, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        
        if user_id:
            active_connections[user_id] = sid
            # Update user status
            await db.users.update_one(
                {"id": user_id},
                {"$set": {"is_online": True}}
            )
            # Notify friends
            await sio.emit('user_online', {"user_id": user_id})
            await sio.emit('authenticated', {"success": True}, room=sid)
    except Exception as e:
        logger.error(f"Authentication error: {str(e)}")
        await sio.emit('authenticated', {"success": False}, room=sid)

@sio.event
async def send_message(sid, data):
    try:
        from_user_id = data.get('from_user_id')
        to_user_id = data.get('to_user_id')
        content = data.get('content')
        
        # Create message
        message = Message(
            from_user_id=from_user_id,
            to_user_id=to_user_id,
            content=content,
            status="sent"
        )
        
        doc = message.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        
        await db.messages.insert_one(doc)
        
        # Send to receiver if online
        if to_user_id in active_connections:
            doc['status'] = 'delivered'
            await db.messages.update_one({"id": message.id}, {"$set": {"status": "delivered"}})
            await sio.emit('receive_message', doc, room=active_connections[to_user_id])
        
        # Send confirmation to sender
        await sio.emit('message_sent', doc, room=sid)
        
    except Exception as e:
        logger.error(f"Send message error: {str(e)}")

@sio.event
async def typing_start(sid, data):
    to_user_id = data.get('to_user_id')
    from_user_id = data.get('from_user_id')
    
    if to_user_id in active_connections:
        await sio.emit('user_typing', {"user_id": from_user_id}, room=active_connections[to_user_id])

@sio.event
async def typing_stop(sid, data):
    to_user_id = data.get('to_user_id')
    from_user_id = data.get('from_user_id')
    
    if to_user_id in active_connections:
        await sio.emit('user_stop_typing', {"user_id": from_user_id}, room=active_connections[to_user_id])

@sio.event
async def message_read(sid, data):
    message_id = data.get('message_id')
    from_user_id = data.get('from_user_id')
    
    # Update message status
    await db.messages.update_one({"id": message_id}, {"$set": {"status": "read"}})
    
    # Notify sender
    message = await db.messages.find_one({"id": message_id})
    if message and message['from_user_id'] in active_connections:
        await sio.emit('message_read_receipt', {"message_id": message_id}, room=active_connections[message['from_user_id']])

# WebRTC signaling
@sio.event
async def call_offer(sid, data):
    to_user_id = data.get('to_user_id')
    from_user_id = data.get('from_user_id')
    offer = data.get('offer')
    
    # Create call log
    call_log = CallLog(
        caller_id=from_user_id,
        receiver_id=to_user_id,
        status="ringing"
    )
    doc = call_log.model_dump()
    doc['started_at'] = doc['started_at'].isoformat()
    if doc['ended_at']:
        doc['ended_at'] = doc['ended_at'].isoformat()
    await db.call_logs.insert_one(doc)
    
    # Send to receiver if online
    if to_user_id in active_connections:
        await sio.emit('incoming_call', {
            "call_id": call_log.id,
            "from_user_id": from_user_id,
            "offer": offer
        }, room=active_connections[to_user_id])
    else:
        # User offline, mark as missed
        await db.call_logs.update_one({"id": call_log.id}, {"$set": {"status": "missed"}})
        await sio.emit('call_failed', {"reason": "User offline"}, room=sid)

@sio.event
async def call_answer(sid, data):
    call_id = data.get('call_id')
    answer = data.get('answer')
    from_user_id = data.get('from_user_id')
    
    # Update call log
    await db.call_logs.update_one({"id": call_id}, {"$set": {"status": "answered"}})
    
    # Get call details
    call = await db.call_logs.find_one({"id": call_id})
    if call and call['caller_id'] in active_connections:
        await sio.emit('call_answered', {
            "call_id": call_id,
            "answer": answer
        }, room=active_connections[call['caller_id']])

@sio.event
async def call_ice_candidate(sid, data):
    to_user_id = data.get('to_user_id')
    candidate = data.get('candidate')
    
    if to_user_id in active_connections:
        await sio.emit('ice_candidate', {"candidate": candidate}, room=active_connections[to_user_id])

@sio.event
async def call_reject(sid, data):
    call_id = data.get('call_id')
    
    # Update call log
    await db.call_logs.update_one(
        {"id": call_id},
        {"$set": {"status": "rejected", "ended_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    # Notify caller
    call = await db.call_logs.find_one({"id": call_id})
    if call and call['caller_id'] in active_connections:
        await sio.emit('call_rejected', {"call_id": call_id}, room=active_connections[call['caller_id']])

@sio.event
async def call_end(sid, data):
    call_id = data.get('call_id')
    duration = data.get('duration', 0)
    
    # Update call log
    await db.call_logs.update_one(
        {"id": call_id},
        {"$set": {
            "status": "answered",
            "duration": duration,
            "ended_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    # Notify other user
    call = await db.call_logs.find_one({"id": call_id})
    if call:
        other_user_id = call['receiver_id'] if call['caller_id'] != data.get('from_user_id') else call['caller_id']
        if other_user_id in active_connections:
            await sio.emit('call_ended', {"call_id": call_id}, room=active_connections[other_user_id])

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

# Create indexes on startup
@app.on_event("startup")
async def create_indexes():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("username")
    await db.friend_requests.create_index(["from_user_id", "to_user_id"])
    await db.messages.create_index(["from_user_id", "to_user_id"])
    await db.notifications.create_index("user_id")
    logger.info("Database indexes created")