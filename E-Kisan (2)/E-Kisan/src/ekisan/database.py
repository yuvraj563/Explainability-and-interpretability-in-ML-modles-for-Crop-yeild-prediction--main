from sqlalchemy import create_engine, Column, Integer, String, Boolean, JSON, ForeignKey, DateTime
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from sqlalchemy.sql import func
import os

# SQLite database URL
# Using an absolute path relative to the current working directory to ensure it is found
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
# Going up two levels to reach the root of the project (E-Kisan) if needed, or keeping it in src/ekisan
# Let's keep it in the project root for persistence
DB_DIR = os.path.join(BASE_DIR, "..", "..") # src/ekisan -> src -> E-Kisan
SQLALCHEMY_DATABASE_URL = f"sqlite:///{os.path.join(DB_DIR, 'ekisan_users.db')}"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    role = Column(String, default="user") # 'user' or 'admin'
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    history_items = relationship("History", back_populates="owner")

class History(Base):
    __tablename__ = "history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    crop = Column(String, index=True)
    predicted_yield = Column(String) # Storing as string to handle formatted values + unit if needed, or float
    timestamp = Column(DateTime(timezone=True), server_default=func.now())
    details = Column(JSON) # Store full input/output details as JSON

    owner = relationship("User", back_populates="history_items")

def init_db():
    Base.metadata.create_all(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
