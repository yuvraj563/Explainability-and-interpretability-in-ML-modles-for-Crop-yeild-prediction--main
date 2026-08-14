import os
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

# Project Root: E-Kisan directory (two levels up from this file: ekisan -> src -> E-Kisan)
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent

# Directories
DATA_DIR = PROJECT_ROOT / "data"
MODELS_DIR = DATA_DIR / "models"
ARTIFACTS_DIR = DATA_DIR / "artifacts"
HISTORY_FILE = DATA_DIR / "prediction_history.json"

# Ensure directories exist
MODELS_DIR.mkdir(parents=True, exist_ok=True)
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

# Target column name
TARGET_COL = "Yield_Tonnes_per_Hectare"

# API Keys (from environment variables)
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
OPENWEATHER_API_KEY = os.getenv("OPENWEATHER_API_KEY", "")

# JWT / Auth Configuration
SECRET_KEY = os.getenv("SECRET_KEY", "ekisan-super-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

# Admin Registration Secret
ADMIN_SECRET_KEY = os.getenv("ADMIN_SECRET_KEY", "ekisan-admin-2024")
