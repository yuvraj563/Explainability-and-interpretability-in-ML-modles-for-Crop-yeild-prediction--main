from pydantic import BaseModel
from typing import Optional, List, Any
from datetime import datetime

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: Optional[str] = None
    role: str = "user"

class UserBase(BaseModel):
    username: str
    email: Optional[str] = None

class UserCreate(UserBase):
    password: str
    role: str = "user" # Default to user, admin can be set manually or via specific endpoint
    admin_code: Optional[str] = None # Verification code for admin registration

class User(UserBase):
    id: int
    role: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class History(BaseModel):
    id: int
    user_id: int
    timestamp: datetime
    Crop: str = "" # Top-level for frontend
    State: str = "" # Top-level for frontend
    Season: str = "" # Top-level for frontend
    Area: float = 0.0 # Top-level for frontend
    predicted_yield: float = 0.0 # Top-level for frontend
    total_production: float = 0.0 # Top-level for frontend
    details: dict = {}

    class Config:
        from_attributes = True
