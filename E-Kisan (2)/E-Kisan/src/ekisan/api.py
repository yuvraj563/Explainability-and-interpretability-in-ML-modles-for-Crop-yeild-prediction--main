from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import Optional
import joblib
import json
import pandas as pd
import numpy as np
from groq import Groq
from .config import MODELS_DIR, ARTIFACTS_DIR, DATA_DIR, GROQ_API_KEY, HISTORY_FILE
from .preprocessing import load_preprocessor
from .utils import get_logger
from .services.weather_service import get_current_weather
import sys
import os
from fastapi.security import OAuth2PasswordRequestForm
from fastapi import Depends, status
from sqlalchemy.orm import Session
from datetime import timedelta
from . import models, database, auth, config
from sqlalchemy import func

# Initialize Database
database.init_db()

# Add User Site Packages if not present (Fix for ModuleNotFoundError)
user_site = os.path.expanduser("~") + r"\AppData\Roaming\Python\Python311\site-packages"
if user_site not in sys.path:
    sys.path.append(user_site)

# SHAP Import (Optional)
try:
    import shap
except ImportError:
    pass

# Model classes for joblib loading compatibility
try:
    from xgboost import XGBRegressor
    from catboost import CatBoostRegressor
    from lightgbm import LGBMRegressor
    from sklearn.ensemble import RandomForestRegressor, VotingRegressor
except ImportError:
    pass

logger = get_logger(__name__)

# Feature name translations for display
FEATURE_TRANSLATIONS = {
    "Rainfall(mm)": "Rainfall",
    "Fertilizer(kg/acre)": "Fertilizer",
    "Pesticide(kg/acre)": "Pesticide",
    "Temperature(°C)": "Temperature",
    "Humidity(%)": "Humidity",
    "Soil_pH": "Soil pH",
    "Area_Hectare": "Area",
    "Year": "Year",
    "Region": "Region",
    "Soil_Type": "Soil Type"
}

def save_prediction_to_history(data: dict):
    """Save a prediction record to the history file."""
    try:
        history = []
        if HISTORY_FILE.exists():
            with open(HISTORY_FILE, 'r') as f:
                history = json.load(f)
        
        # Add timestamp and ID
        record = {
            "id": str(len(history) + 1),
            "timestamp": pd.Timestamp.now().isoformat(),
            **data
        }
        
        history.append(record)
        
        # Keep only last 100 records to prevent file bloat
        if len(history) > 100:
            history = history[-100:]
            
        with open(HISTORY_FILE, 'w') as f:
            json.dump(history, f, indent=4)
        logger.info(f"Saved prediction to history. Total records: {len(history)}")
    except Exception as e:
        logger.error(f"Failed to save prediction to history: {e}")

# Load Metadata for UI Dropdowns
METADATA = {}
EXPERT_TIPS = {}
REGION_DATA = {}

try:
    metadata_path = ARTIFACTS_DIR / "metadata.json"
    if metadata_path.exists():
        with open(metadata_path, 'r') as f:
            METADATA = json.load(f)
        logger.info(f"Loaded metadata with {len(METADATA)} categorical fields")
    
    tips_path = DATA_DIR / "expert_tips.json"
    if tips_path.exists():
        with open(tips_path, 'r') as f:
            EXPERT_TIPS = json.load(f)
        logger.info("Loaded expert crop tips")
        
    region_path = DATA_DIR / "region_data.json"
    if region_path.exists():
        with open(region_path, 'r') as f:
            REGION_DATA = json.load(f)
        logger.info("Loaded region-wise crop data")
except Exception as e:
    logger.error(f"Failed to load metadata/tips/regions: {e}")

app = FastAPI(title="E-Kisan API", description="Crop Yield Prediction API")

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Static for SHAP plots
app.mount("/static", StaticFiles(directory=ARTIFACTS_DIR), name="static")

@app.get("/")
def home():
    return {"status": "online", "message": "E-Kisan API is running. Visit /docs for Swagger UI.", "version": "1.2.0"}

@app.get("/debug-ping")
def debug_ping():
    return {"status": "pong", "version": "1.2.999-TEST"}

@app.get("/metadata")
def get_metadata():
    # Ensure Crop key exists for frontend compatibility
    data = METADATA.copy()
    if "Crop_Type" in data and "Crop" not in data:
        data["Crop"] = data["Crop_Type"]
    return data

@app.post("/register", response_model=models.Token)
def register(user: models.UserCreate, db: Session = Depends(database.get_db)):
    db_user = db.query(database.User).filter(database.User.username == user.username).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Username already registered")
    
    # Secure Admin Registration
    if user.role == "admin":
        if not user.admin_code or user.admin_code != config.ADMIN_SECRET_KEY:
            logger.warning(f"SECURITY: Blocked admin registration for {user.username}. Provided code: {user.admin_code}")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, 
                detail="Invalid admin verification code. Please contact system administrator."
            )

    hashed_password = auth.get_password_hash(user.password)
    db_user = database.User(
        username=user.username,
        email=user.email,
        hashed_password=hashed_password,
        role=user.role,
        is_active=True
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    
    # Auto-login after registration
    access_token_expires = timedelta(minutes=config.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = auth.create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/token", response_model=models.Token)
async def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(database.get_db)):
    user = db.query(database.User).filter(database.User.username == form_data.username).first()
    if not user or not auth.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token_expires = timedelta(minutes=config.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = auth.create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}

@app.get("/users/me", response_model=models.User)
async def read_users_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user

@app.get("/admin/dashboard")
async def get_admin_dashboard(current_user: models.User = Depends(auth.get_admin_user), db: Session = Depends(database.get_db)):
    """
    Get aggregated statistics for the admin dashboard.
    Only accessible by users with role='admin'.
    """
    try:
        # 1. Total Farmers (Users with role='user')
        total_farmers = db.query(database.User).filter(database.User.role == "user").count()
        
        # 2. Total Predictions (Count of all History items)
        total_predictions = db.query(database.History).count()
        
        # 3. Recent Activity (Last 5 predictions)
        recent_history = db.query(database.History).order_by(database.History.timestamp.desc()).limit(5).all()
        recent_activity = []
        for h in recent_history:
            user = db.query(database.User).filter(database.User.id == h.user_id).first()
            recent_activity.append({
                "id": h.id,
                "user": user.username if user else "Unknown",
                "crop": h.crop,
                "timestamp": h.timestamp.isoformat() if h.timestamp else None
            })
            
        # 4. Crop Popularity (Group by Crop)
        crop_counts = db.query(database.History.crop, func.count(database.History.crop)).group_by(database.History.crop).all()
        crop_stats = [{"name": c[0], "value": c[1]} for c in crop_counts]
        crop_stats.sort(key=lambda x: x["value"], reverse=True)
        
        # 5. All Users List (Farmers + Admins)
        farmers = db.query(database.User).all()
        farmer_list = []
        for f in farmers:
            pred_count = db.query(database.History).filter(database.History.user_id == f.id).count()
            farmer_list.append({
                "id": f.id,
                "username": f.username,
                "email": f.email,
                "role": f.role,
                "joined_at": f.created_at.strftime("%Y-%m-%d") if f.created_at else "N/A",
                "predictions": pred_count
            })
            
        # 6. Active Alerts (Mock for now, or link to a real table if created)
        active_alerts = 3 # Placeholder
            
        return {
            "total_farmers": total_farmers,
            "total_predictions": total_predictions,
            "active_alerts": active_alerts,
            "recent_activity": recent_activity,
            "crop_distribution": crop_stats,
            "farmers": farmer_list
        }
    except Exception as e:
        logger.error(f"Admin Dashboard Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/model_metrics")
def get_model_metrics():
    METRICS_PATH = ARTIFACTS_DIR / "metrics.json"
    if METRICS_PATH.exists():
        with open(METRICS_PATH, "r") as f:
            return json.load(f)
    return {"error": "Metrics not found"}

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # For dev, ideally specific domains in prod
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load artifacts
try:
    preprocessor = load_preprocessor()
    logger.info("Preprocessor loaded successfully")
    
    # Load best model
    model_path = MODELS_DIR / "best_model.joblib" 
    fallback_path = MODELS_DIR / "XGBoost.joblib"
    
    if model_path.exists():
        model = joblib.load(model_path)
        logger.info(f"Loaded BEST model from {model_path}")
    elif fallback_path.exists():
        model = joblib.load(fallback_path)
        logger.info(f"Loaded fallback model from {fallback_path}")
    else:
        logger.warning(f"Model file {model_path} not found. Trying scan...")
        # Try to find any joblib model in MODELS_DIR
        available_models = list(MODELS_DIR.glob("*.joblib"))
        if available_models:
            model = joblib.load(available_models[0])
            logger.info(f"Loaded available model: {available_models[0]}")
        else:
            logger.error("No models found in MODELS_DIR. API will fail on predict.")
            model = None
except Exception as e:
    logger.error(f"Failed to load artifacts: {e}")
    model = None
    preprocessor = None

# Load SHAP Explainer
try:
    explainer_path = ARTIFACTS_DIR / "shap_explainer.joblib"
    feature_names_path = ARTIFACTS_DIR / "feature_names.joblib"
    
    if explainer_path.exists() and feature_names_path.exists():
        explainer = joblib.load(explainer_path)
        feature_names = joblib.load(feature_names_path)
    else:
        explainer = None
        feature_names = []
        logger.warning("SHAP explainer or feature names not found.")
except Exception as e:
    logger.error(f"Failed to load SHAP artifacts: {e}")
    explainer = None
    feature_names = []

class CropInput(BaseModel):
    Crop: str
    Season: str
    State: str
    Area: float
    # Production is in training data but not input by user. 
    # We default it to 0 as it likely represents output/historical. 
    # If the model relies heavily on it, this might skew results, but it fixes the integration.
    Production: float = 0.0
    Temperature: float | str
    Annual_Rainfall: float | str
    Fertilizer: float
    Pesticide: float
    Crop_Year: int = 2024 # Default year if not provided
    
    # New fields present in UI but missing in original API
    Soil_Type: str | None = None
    Humidity: float | str | None = None
    Soil_pH: float | None = None

class ChatInput(BaseModel):
    message: str
    language: str = "en" # "en", "hi", "mr"
    context: Optional[dict] = None

class WeatherInput(BaseModel):
    Temperature: float
    Wind_Speed: float
    Humidity: float = 50.0
    Rainfall_Expected: float
    Storm_Warning: bool = False



# --- FARMER FRIENDLY MAPPINGS ---
INPUT_MAPPINGS = {
    "Rainfall": {
        "No Rain": 0.0,
        "Light Rain": 400.0,
        "Medium Rain": 1000.0,
        "Heavy Rain": 2000.0
    },
    "Temperature": {
        "Cold": 15.0,
        "Moderate": 25.0,
        "Hot": 35.0,
        "Very Hot": 42.0
    },
    "Humidity": {
        "Low": 30.0,
        "Normal": 60.0,
        "High": 85.0
    },
    "Soil_Moisture": {
        "Dry": 20.0,
        "Slightly Wet": 45.0,
        "Wet": 70.0,
        "Waterlogged": 95.0
    }
}

def map_value(category: str, value: float | str) -> float:
    if isinstance(value, str):
        return INPUT_MAPPINGS.get(category, {}).get(value, 0.0)
    return float(value)

@app.delete("/admin/history/{item_id}")
def delete_admin_history_item(item_id: int, current_user: models.User = Depends(auth.get_admin_user), db: Session = Depends(database.get_db)):
    """
    Admin endpoint to delete any history item.
    """
    item = db.query(database.History).filter(database.History.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="History item not found")
    
    db.delete(item)
    db.commit()
    return {"message": "Record deleted successfully"}

@app.get("/admin/user/{user_id}/history")
def get_user_history_admin(user_id: int, current_user: models.User = Depends(auth.get_admin_user), db: Session = Depends(database.get_db)):
    """
    Admin endpoint to get history of a specific user.
    """
    history = db.query(database.History).filter(database.History.user_id == user_id).order_by(database.History.timestamp.desc()).all()
    return history

@app.delete("/admin/user/{user_id}")
def delete_user_admin(user_id: int, current_user: models.User = Depends(auth.get_admin_user), db: Session = Depends(database.get_db)):
    """
    Admin endpoint to delete a user and their history.
    """
    user = db.query(database.User).filter(database.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Cascade delete history (if not automatically handled by DB constraints, but explicit is safer here for SQLite)
    db.query(database.History).filter(database.History.user_id == user_id).delete()
    
    db.delete(user)
    db.commit()
    logger.info(f"Admin {current_user.username} deleted user {user.username}")
    return {"message": "User and their history deleted successfully"}


@app.post("/predict")
def predict(input_data: CropInput, current_user: Optional[models.User] = Depends(auth.get_current_user_optional), db: Session = Depends(database.get_db)):
    if not model or not preprocessor:
        raise HTTPException(status_code=503, detail="Model not loaded")
    

    try:
        # Convert to DF
        data = input_data.model_dump()
        
        # Apply Farmer-friendly Mapping
        data['Annual_Rainfall'] = map_value("Rainfall", data['Annual_Rainfall'])
        data['Temperature'] = map_value("Temperature", data['Temperature'])
        if data.get('Humidity') is not None:
            data['Humidity'] = map_value("Humidity", data['Humidity'])
        
        # Map API field names to dataset column names
        # The model was trained on dataset columns with units in parentheses
        field_mapping = {
            'Crop': 'Crop_Type',
            'Temperature': 'Temperature(°C)',
            'Annual_Rainfall': 'Rainfall(mm)',
            'Humidity': 'Humidity(%)',
            'Fertilizer': 'Fertilizer(kg/acre)',
            'Pesticide': 'Pesticide(kg/acre)',
            'Crop_Year': 'Year',
            'Area': 'Area_Hectare',
            'Production': 'Production_Tonnes'
        }
        
        # Rename fields to match dataset columns
        mapped_data = {}
        for api_field, value in data.items():
            dataset_field = field_mapping.get(api_field, api_field)
            mapped_data[dataset_field] = value
        
        # Add Region based on State (required by model)
        state_to_region = {
            'Punjab': 'North', 'Haryana': 'North', 'Uttar Pradesh': 'North', 
            'Uttarakhand': 'North', 'Himachal Pradesh': 'North', 'Jammu and Kashmir': 'North',
            'Maharashtra': 'West', 'Gujarat': 'West', 'Rajasthan': 'West',
            'Andhra Pradesh': 'South', 'Karnataka': 'South', 'Kerala': 'South', 
            'Tamil Nadu': 'South', 'Telangana': 'South',
            'West Bengal': 'East', 'Bihar': 'East', 'Odisha': 'East', 
            'Jharkhand': 'East', 'Assam': 'East', 'Tripura': 'East', 
            'Meghalaya': 'East', 'Manipur': 'East', 'Mizoram': 'East', 'Nagaland': 'East',
            'Madhya Pradesh': 'Central', 'Chhattisgarh': 'Central'
        }
        mapped_data['Region'] = state_to_region.get(input_data.State, 'Central')
        
        df = pd.DataFrame([mapped_data])
        
        # The model was trained on these specific columns (excluding target and dropped columns)
        expected_columns = [
            'Year', 'Crop_Type', 'Season', 'State', 'Area_Hectare', 
            'Temperature(°C)', 'Rainfall(mm)', 'Humidity(%)', 'Soil_pH',
            'Fertilizer(kg/acre)', 'Pesticide(kg/acre)', 'Soil_Type', 'Region'
        ]
            
        # Ensure only expected columns are passed
        df = df[expected_columns]
        
        X_processed = preprocessor.transform(df)
        
        # Predict Base
        prediction_base = model.predict(X_processed)[0]
        
        # --- What-If Analysis (Counterfactuals) ---
        what_if = []
        
        # Scenario 1: Increase Fertilizer by 20%
        df_fert_up = df.copy()
        df_fert_up['Fertilizer(kg/acre)'] = df_fert_up['Fertilizer(kg/acre)'] * 1.2
        X_fert_up = preprocessor.transform(df_fert_up)
        pred_fert_up = model.predict(X_fert_up)[0]
        diff_fert = pred_fert_up - prediction_base
        
        if abs(diff_fert) > 0.01:
            what_if.append({
                "scenario": "Increase Fertilizer by 20%",
                "change": float(diff_fert),
                "new_yield": float(pred_fert_up)
            })
            
        # Scenario 2: Increase Rainfall by 20%
        df_rain_up = df.copy()
        df_rain_up['Rainfall(mm)'] = df_rain_up['Rainfall(mm)'] * 1.2
        X_rain_up = preprocessor.transform(df_rain_up)
        pred_rain_up = model.predict(X_rain_up)[0]
        diff_rain = pred_rain_up - prediction_base
        
        if abs(diff_rain) > 0.01:
             what_if.append({
                "scenario": "Increase Rainfall by 20%",
                "change": float(diff_rain),
                "new_yield": float(pred_rain_up)
            })

        # --- Real SHAP Values ---
        explanation = []
        if explainer and hasattr(explainer, "shap_values"):
            try:
                # Calculate SHAP
                shap_matrix = explainer.shap_values(X_processed)
                # Handle matrix shape (XGBoost might return [n_samples, n_features])
                if isinstance(shap_matrix, list): # For some tree models
                    shap_vals = shap_matrix[0][0]
                elif len(shap_matrix.shape) > 1:
                    shap_vals = shap_matrix[0]
                else:
                    shap_vals = shap_matrix
                
                # Pair with feature names
                # Ensure feature names length matches shap values
                if len(feature_names) == len(shap_vals):
                   
                    # Convert to list of dicts
                    feats = []
                    
                    input_crop = input_data.Crop
                    input_state = input_data.State
                    input_season = input_data.Season
                    
                    for name, val in zip(feature_names, shap_vals):
                        # Preprocessor adds num__ or cat__ prefix
                        clean_name = name.split("__")[-1] if "__" in name else name
                        
                        # Default value
                        factor_value = ""
                        
                        # Filter Logic: Only show the categories that MATCH the input
                        if "Crop_Type_" in clean_name:
                             cat_val = clean_name.replace("Crop_Type_", "")
                             if cat_val != input_crop: 
                                 continue
                             display_name = "Crop"
                             factor_value = input_crop
                        elif "State_" in clean_name:
                             cat_val = clean_name.replace("State_", "")
                             if cat_val != input_state:
                                 continue
                             display_name = "State"
                             factor_value = input_state
                        elif "Season_" in clean_name:
                             cat_val = clean_name.replace("Season_", "")
                             if cat_val != input_season:
                                 continue
                             display_name = "Season"
                             factor_value = input_season
                        elif "Soil_Type_" in clean_name:
                             cat_val = clean_name.replace("Soil_Type_", "")
                             if cat_val != input_data.Soil_Type:
                                 continue
                             display_name = "Soil Type"
                             factor_value = input_data.Soil_Type or "Unknown"
                        elif "Region_" in clean_name:
                             cat_val = clean_name.replace("Region_", "")
                             if cat_val != state_to_region.get(input_state, "Central"):
                                 continue
                             display_name = "Region"
                             factor_value = cat_val
                        else:
                             # Numerical features
                             display_name = FEATURE_TRANSLATIONS.get(clean_name, clean_name)
                             # Map back to input values
                             if clean_name == "Fertilizer":
                                 factor_value = f"{input_data.Fertilizer} kg"
                             elif clean_name == "Pesticide":
                                 factor_value = f"{input_data.Pesticide} kg"
                             elif clean_name == "Area":
                                 factor_value = f"{input_data.Area} ha"
                             elif clean_name == "Crop_Year":
                                 factor_value = str(input_data.Crop_Year)
                             elif clean_name == "Soil_pH":
                                 factor_value = str(input_data.Soil_pH or 6.5)
                             elif "Annual_Rainfall" in clean_name:
                                 factor_value = str(input_data.Annual_Rainfall)
                             elif "Temperature" in clean_name:
                                 factor_value = str(input_data.Temperature)
                             elif "Humidity" in clean_name:
                                 factor_value = str(input_data.Humidity or "Normal")
                             else:
                                 factor_value = ""
                        
                        feats.append({
                            "feature": display_name, 
                            "impact": float(val),
                            "value": factor_value
                        })
                    
                    requested_factors = ["Crop", "Year", "Fertilizer", "Rainfall", "Temperature"]
                    
                    # Sort by absolute impact
                    feats.sort(key=lambda x: abs(x["impact"]), reverse=True)
                    
                    # Create final explanation list
                    # First, include requested factors if found
                    explanation = []
                    found_requested = set()
                    
                    for factor in requested_factors:
                        for f in feats:
                            if f["feature"] == factor:
                                explanation.append(f)
                                found_requested.add(factor)
                                break
                    
                    # Then fill up to 5 with other high-impact features
                    for f in feats:
                        if len(explanation) >= 5:
                            break
                        if f["feature"] not in found_requested:
                            # Skip target/leaky columns in explanation
                            if "Production" in f["feature"]:
                                continue
                            explanation.append(f)
                else:
                    logger.warning(f"Feature names ({len(feature_names)}) and SHAP values ({len(shap_vals)}) mismatch.")
            except Exception as se:
                logger.error(f"SHAP calculation failed: {se}")

        if not explanation:
            # Fallback Mock if SHAP fails or not loaded
            explanation = [
                {"feature": "Crop", "impact": 0.2, "value": input_data.Crop},
                {"feature": "Annual Rainfall (Warshik Paus)", "impact": 0.15 + (float(diff_rain) / 5.0) if 'diff_rain' in locals() else 0.1, "value": input_data.Annual_Rainfall},
                {"feature": "Fertilizer (Khat)", "impact": 0.12 + (float(diff_fert) / 5.0) if 'diff_fert' in locals() else 0.1, "value": input_data.Fertilizer},
                {"feature": "Soil pH", "impact": -0.05, "value": input_data.Soil_pH or 6.5},
                 {"feature": "Field Area", "impact": 0.08, "value": input_data.Area}
            ]
        
        # Ensure Crop is always in the explanation
        has_crop = any(f["feature"] == "Crop" for f in explanation)
        if not has_crop and explanation:
            # Add Crop at the beginning with a reasonable impact
            crop_impact = 0.15  # Default positive impact for crop selection
            explanation.insert(0, {"feature": "Crop", "impact": crop_impact, "value": input_data.Crop})
        
        # Calculate Confidence Interval (Heuristic: 5.0% margin for ~98% R2 accuracy)
        confidence_margin = prediction_base * 0.05
        lower_bound = max(0, prediction_base - confidence_margin)
        upper_bound = prediction_base + confidence_margin
        
        # Calculate Total Production (Yield × Area)
        total_production = prediction_base * input_data.Area

        result = {
            "predicted_yield": float(prediction_base),
            "total_production": float(total_production),
            "area": float(input_data.Area),
            "unit": "tonnes/hectare",
            "confidence_interval": {
                "lower": float(lower_bound),
                "upper": float(upper_bound)
            },
            "explanation": explanation,
            "what_if": what_if
        }

        # Save to database if user is logged in
        # Define history_record for legacy file saving
        history_record = {
            **input_data.model_dump(),
            "predicted_yield": float(prediction_base),
            "total_production": float(total_production)
        }

        if current_user:
            try:
                db_history = database.History(
                    user_id=current_user.id,
                    crop=input_data.Crop,
                    predicted_yield=f"{prediction_base:.2f}",
                    details=result # content is JSON compatible
                )
                db.add(db_history)
                db.commit()
                db.refresh(db_history)
                logger.info(f"Saved prediction to DB for user {current_user.username}")
            except Exception as e:
                 logger.error(f"Failed to save to DB: {e}")

        return result
        
    except Exception as e:
        logger.error(f"Prediction failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/suggest-crop")
async def suggest_crop(input_data: CropInput):
    """
    Suggest better crops based on farm conditions using AI.
    Tests all available crops and returns top 3 recommendations with Groq-generated explanations.
    """
    try:
        # List of all available crops - prioritize metadata, fallback to hardcoded list
        ALL_CROPS = METADATA.get("Crop_Type", [
            'Arhar', 'Bajra', 'Barley', 'Cardamom', 'Castorseed', 'Chickpea', 
            'Chillies', 'Cotton', 'Ginger', 'Groundnut', 'Jowar', 'Jute', 
            'Maize', 'Onion', 'Other Cash Crops', 'Other Cereals', 'Other Fibre', 
            'Other Fruits', 'Other Oilseeds', 'Other Pulses', 'Other Vegetables', 
            'Potato', 'Rice', 'Soybean', 'Sugarcane', 'Sunflower', 'Turmeric', 'Wheat'
        ])
        
        current_crop = input_data.Crop
        suggestions = []
        
        # Field mapping (reuse from predict)
        field_mapping = {
            'Crop': 'Crop_Type',
            'Crop_Year': 'Year',
            'Annual_Rainfall': 'Rainfall(mm)',
            'Fertilizer': 'Fertilizer(kg/acre)',
            'Pesticide': 'Pesticide(kg/acre)',
            'Temperature': 'Temperature(°C)',
            'Humidity': 'Humidity(%)',
            'Soil_pH': 'Soil_pH',
            'Soil_Type': 'Soil_Type',
            'Area': 'Area_Hectare',
            'Production': 'Production_Tonnes'
        }
        
        state_to_region = {
            'Punjab': 'North', 'Haryana': 'North', 'Uttar Pradesh': 'North', 
            'Uttarakhand': 'North', 'Himachal Pradesh': 'North', 'Jammu and Kashmir': 'North',
            'Maharashtra': 'West', 'Gujarat': 'West', 'Rajasthan': 'West',
            'Andhra Pradesh': 'South', 'Karnataka': 'South', 'Kerala': 'South', 
            'Tamil Nadu': 'South', 'Telangana': 'South',
            'West Bengal': 'East', 'Bihar': 'East', 'Odisha': 'East', 
            'Jharkhand': 'East', 'Assam': 'East', 'Tripura': 'East', 
            'Meghalaya': 'East', 'Manipur': 'East', 'Mizoram': 'East', 'Nagaland': 'East',
            'Madhya Pradesh': 'Central', 'Chhattisgarh': 'Central'
        }
        
        # Test each crop with the same conditions
        for crop in ALL_CROPS:
            if crop == current_crop:
                continue  # Skip current crop
            
            try:
                # Create test data
                test_data = input_data.model_dump()
                test_data['Crop'] = crop
                
                # Apply Farmer-friendly Mapping (Crucial step missed before)
                test_data['Annual_Rainfall'] = map_value("Rainfall", test_data['Annual_Rainfall'])
                test_data['Temperature'] = map_value("Temperature", test_data['Temperature'])
                if test_data.get('Humidity') is not None:
                    test_data['Humidity'] = map_value("Humidity", test_data['Humidity'])
                
                mapped_data = {}
                for api_field, value in test_data.items():
                    dataset_field = field_mapping.get(api_field, api_field)
                    mapped_data[dataset_field] = value
                
                mapped_data['Region'] = state_to_region.get(input_data.State, 'Central')
                
                df = pd.DataFrame([mapped_data])
                X_processed = preprocessor.transform(df)
                
                if hasattr(X_processed, 'toarray'):
                    X_processed = X_processed.toarray()
                
                predicted_yield = model.predict(X_processed)[0]
                total_production = predicted_yield * input_data.Area
                
                suggestions.append({
                    'crop': crop,
                    'predicted_yield': float(predicted_yield),
                    'total_production': float(total_production)
                })
                
            except Exception as e:
                logger.warning(f"Failed to predict for crop {crop}: {e}")
                continue
        
        # 1. Get current crop prediction for comparison FIRST
        current_data = input_data.model_dump()
        
        # Apply Farmer-friendly Mapping
        current_data['Annual_Rainfall'] = map_value("Rainfall", current_data['Annual_Rainfall'])
        current_data['Temperature'] = map_value("Temperature", current_data['Temperature'])
        if current_data.get('Humidity') is not None:
            data_hum = current_data.get('Humidity')
            if data_hum is not None:
                current_data['Humidity'] = map_value("Humidity", data_hum)
            
        current_mapped = {}
        for api_field, value in current_data.items():
            dataset_field = field_mapping.get(api_field, api_field)
            current_mapped[dataset_field] = value
        current_mapped['Region'] = state_to_region.get(input_data.State, 'Central')
        current_df = pd.DataFrame([current_mapped])
        current_X = preprocessor.transform(current_df)
        if hasattr(current_X, 'toarray'):
            current_X = current_X.toarray()
        current_yield = float(model.predict(current_X)[0])

        logger.info(f"Generated {len(suggestions)} possible crop predictions. Current yield: {current_yield:.2f}")
        
        # 2. Filter to ONLY include crops with HIGHER yield than current
        better_suggestions = [s for s in suggestions if s['predicted_yield'] > current_yield]
        
        # 3. Calculate improvement and score based on RELATIVE potential
        # We also want to penalize water-heavy crops if rainfall is low
        num_rainfall = map_value("Rainfall", input_data.Annual_Rainfall)
        is_dry = num_rainfall < 600
        
        for s in better_suggestions:
            yield_gain = s['predicted_yield'] - current_yield
            s['improvement_percentage'] = round((yield_gain / current_yield * 100), 1) if current_yield > 0 else 100.0
            
            # Suitability Score: base it on improvement % 
            # But apply penalties/bonuses for climate factors
            s['suitability_score'] = s['improvement_percentage']
            
            if is_dry:
                # Radical penalty for high-water crops in dry areas to ensure variety
                if s['crop'] in ['Sugarcane', 'Rice', 'Jute', 'Cotton']:
                    s['suitability_score'] *= 0.05  # Reduce score by 95%
                # Strong bonus for drought tolerant crops
                if s['crop'] in ['Bajra', 'Jowar', 'Groundnut', 'Sunflower', 'Maize']:
                    s['suitability_score'] *= 2.0 # Double the score
        
        # 4. Sort by SUITABILITY SCORE (not absolute tonnage)
        better_suggestions.sort(key=lambda x: x['suitability_score'], reverse=True)
        top_suggestions = better_suggestions[:3]
        
        logger.info(f"Top suited suggestions (Rainfall={num_rainfall}): {[s['crop'] for s in top_suggestions]}")
        
        # Use Groq API to generate explanations for top suggestions
        groq_client = Groq(api_key=GROQ_API_KEY)
        
        for suggestion in top_suggestions:
            improvement = ((suggestion['predicted_yield'] - current_yield) / current_yield) * 100 if current_yield > 0 else 100.0
                
            suggestion['improvement_percentage'] = round(improvement, 1)
            
            # Generate explanation using Groq with focus on negative factors
            prompt = f"""You are an agricultural expert advisor. A farmer is currently growing {current_crop} with a predicted yield of {current_yield:.2f} t/ha.
However, some factors might be limiting this yield.

Farm Conditions:
- State: {input_data.State}, Season: {input_data.Season}
- Rainfall: {input_data.Annual_Rainfall}, Temperature: {input_data.Temperature}
- Soil: {input_data.Soil_Type}, pH: {input_data.Soil_pH}

The AI suggests switching to {suggestion['crop']} for a {suggestion['improvement_percentage']:+.1f}% yield improvement ({suggestion['predicted_yield']:.2f} t/ha).

Explain why {suggestion['crop']} is more suited for these specific conditions, especially considering any negative factors (like rainfall levels or temperature). Be brief (2-3 sentences), expert, and encouraging."""

            try:
                chat_completion = groq_client.chat.completions.create(
                    messages=[{"role": "user", "content": prompt}],
                    model="llama-3.3-70b-versatile",
                    temperature=0.7,
                    max_tokens=200
                )
                suggestion['explanation'] = chat_completion.choices[0].message.content.strip()
            except Exception as e:
                logger.error(f"Groq API failed: {e}")
                suggestion['explanation'] = f"{suggestion['crop']} is well-suited for your {input_data.Season} season conditions and {input_data.Soil_Type} soil type."
            
            # Add key factors
            key_factors = []
            if improvement > 10:
                key_factors.append("Higher yield potential")
            
            # Map values for logic check
            num_rainfall = map_value("Rainfall", input_data.Annual_Rainfall)
            
            if suggestion['crop'] in ['Rice', 'Sugarcane'] and num_rainfall > 150:
                key_factors.append("Rainfall compatibility")
            if suggestion['crop'] in ['Wheat', 'Barley'] and input_data.Temperature in ['Cool', 'Moderate']:
                key_factors.append("Temperature suitability")
            if not key_factors:
                key_factors.append("Soil compatibility")
            
            suggestion['key_factors'] = key_factors
        
        return {
            "current_crop": current_crop,
            "current_yield": current_yield,
            "current_total_production": float(current_yield * input_data.Area),
            "suggestions": top_suggestions
        }
        
    except Exception as e:
        logger.error(f"Crop suggestion failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/weather")
def get_weather(lat: float = None, lon: float = None, city: str = None):
    """
    Get current weather for coordinates or city.
    """
    if not lat and not lon and not city:
        # Default to a central location if nothing provided (e.g., Nagpur)
        city = "Nagpur"
        
    weather_data = get_current_weather(lat, lon, city)
    if weather_data:
        return weather_data
    else:
        # Return fallback mock data if API fails
        return {
            "temperature": 28.5,
            "humidity": 65,
            "description": "Sunny",
            "rain_expected": 0,
            "wind_speed": 12.5,
            "city": city or "Unknown",
            "icon": "01d"
        }

@app.post("/weather_alerts")
def get_weather_alerts(data: WeatherInput):
    """
    Analyze manual weather inputs and provide alerts/advice.
    """
    alerts = []
    status = "Safe"
    
    # Temperature analysis
    if data.Temperature > 35:
        alerts.append("⚠️ High temperature detected! Ensure adequate irrigation for crops.")
        status = "Alert"
    elif data.Temperature < 10:
        alerts.append("❄️ Low temperature warning! Protect sensitive crops from frost.")
        status = "Warning"
    
    # Wind analysis
    if data.Wind_Speed > 40:
        alerts.append("💨 Strong winds expected! Secure tall crops and structures.")
        status = "Warning"
    elif data.Wind_Speed > 20:
        alerts.append("🌬️ Moderate winds. Monitor crop stability.")
        if status == "Safe":
            status = "Alert"
    
    # Rainfall analysis
    if data.Rainfall_Expected > 100:
        alerts.append("🌧️ Heavy rainfall expected! Ensure proper drainage in fields.")
        status = "Warning"
    elif data.Rainfall_Expected > 50:
        alerts.append("☔ Moderate rainfall expected. Check drainage systems.")
        if status == "Safe":
            status = "Alert"
    elif data.Rainfall_Expected == 0:
        alerts.append("☀️ No rain expected. Plan irrigation accordingly.")
    
    # Storm warning
    if data.Storm_Warning:
        alerts.append("⛈️ STORM WARNING! Secure crops, equipment, and livestock. Avoid field work.")
        status = "Danger"
    
    # If no alerts, provide positive message
    if not alerts:
        alerts.append("✅ Weather conditions are favorable for farming activities.")

    # 1. Spray Window Logic
    spray_status = "Safe"
    spray_msg = "Ideal conditions for pesticide application."
    if data.Wind_Speed > 25 or data.Rainfall_Expected > 0:
        spray_status = "Unsafe"
        spray_msg = "Avoid spraying: High winds or rain will cause chemical drift/washout."
    elif data.Wind_Speed > 15:
        spray_status = "Caution"
        spray_msg = "Moderate winds: Spray with caution to avoid drift."

    # 2. Pest & Disease Risk (Fungal/Pest growth conditions)
    pest_risk = "Low"
    if data.Humidity > 80 and 20 <= data.Temperature <= 32:
        pest_risk = "High"
    elif data.Humidity > 70:
        pest_risk = "Medium"

    return {
        "status": status,
        "alerts": alerts,
        "spray_advisor": {
            "status": spray_status,
            "message": spray_msg
        },
        "pest_risk": {
            "level": pest_risk,
            "humidity": data.Humidity
        }
    }


@app.post("/chat")
async def chat_with_bot(data: ChatInput):
    """
    Chat with KrishiMitra using Groq Llama 3 API.
    Handles multilingual queries (Hindi, Marathi, English).
    """
    try:
        user_msg = data.message
        language = data.language # 'en' or other
        
        # System Prompt Setup (Expert Persona)
        system_prompt = f"""
        You are KrishiMitra, an expert AI agricultural assistant for Indian farmers.
        - You are helpful, polite, and deeply knowledgeable about crops, weather, diseases, and government schemes.
        - **IMPORTANT**: The user has chosen to speak in **{language}**. You MUST reply in **{language}** only.
        - Provide **detailed and comprehensive** answers. Explain concepts clearly.
        - Use bullet points and structured formatting for readability.
        - Use emojis 🌾🚜 appropriately to be friendly.
        - Current context: User is asking about: {user_msg}.
        """
        
        # Call Groq API
        client = Groq(api_key=GROQ_API_KEY)
        
        response = client.chat.completions.create(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_msg}
            ],
            model="llama-3.3-70b-versatile",
            temperature=0.7,
            max_tokens=1024 # Increased for detailed answers
        )
        
        bot_reply = response.choices[0].message.content
        return {"response": bot_reply}

    except Exception as e:
        logger.error(f"Groq Chat Error: {e}")
        return {"response": "Sorry, I am currently unable to connect to the AI service. Please try again later."}

@app.get("/history", response_model=list[models.History])
def get_history(current_user: models.User = Depends(auth.get_current_user), db: Session = Depends(database.get_db)):
    """Retrieve prediction history for the authenticated user, mapped for frontend."""
    db_history = db.query(database.History).filter(database.History.user_id == current_user.id).all()
    
    results = []
    for record in db_history:
        # Extracting top-level fields from details if they exist
        details = record.details or {}
        
        results.append(models.History(
            id=record.id,
            user_id=record.user_id,
            timestamp=record.timestamp,
            Crop=record.crop,
            State=details.get("State", details.get("State_Name", "Unknown")),
            Season=details.get("Season", "Unknown"),
            Area=details.get("Area", 0.0),
            predicted_yield=float(details.get("predicted_yield", 0.0)),
            total_production=float(details.get("total_production", 0.0)),
            details=details
        ))
    
    return results

@app.get("/analytics/summary")
def get_analytics_summary(db: Session = Depends(database.get_db)):
    """Get summarized analytics from database history."""
    try:
        # Get all history records
        history_records = db.query(database.History).all()
        
        if not history_records:
            return {
                "total_predictions": 0,
                "average_yield": 0.0,
                "total_area_analyzed": 0.0,
                "top_crops": [],
                "recent_trends": []
            }
        
        # Convert to DataFrame for easy analysis
        data = []
        for record in history_records:
            item = {
                "id": record.id,
                "Crop": record.crop, # Match frontend uppercase
                "predicted_yield": record.predicted_yield,
                "timestamp": record.timestamp.isoformat() if record.timestamp else None,
                "details": record.details or {}
            }
            # Extract area if available in details
            if record.details and "Area" in record.details:
                item["Area"] = record.details["Area"]
            data.append(item)
            
        df = pd.DataFrame(data)
        
        # Top Crops
        top_crops_counts = df['Crop'].value_counts().reset_index()
        top_crops_counts.columns = ['Crop', 'count'] # Match frontend uppercase
        
        # Yield Trends (Last 10)
        recent_trends = df.tail(10)[['Crop', 'predicted_yield', 'timestamp']].to_dict(orient='records')
        
        # Summary stats
        df['yield_numeric'] = pd.to_numeric(df['predicted_yield'].str.replace(' tons/ha', ''), errors='coerce')
        avg_yield = float(df['yield_numeric'].mean()) if not df.empty else 0.0
        total_area = float(df['Area'].sum()) if 'Area' in df.columns else 0.0
        
        return {
            "total_predictions": len(history_records),
            "average_yield": round(avg_yield, 2),
            "total_area_analyzed": round(total_area, 2),
            "top_crops": top_crops_counts.to_dict(orient='records'),
            "recent_trends": recent_trends
        }
    except Exception as e:
        logger.error(f"Analytics Error: {e}")
        return {
            "total_predictions": 0,
            "average_yield": 0.0,
            "total_area_analyzed": 0.0,
            "top_crops": [],
            "recent_trends": []
        }

@app.delete("/history/{item_id}")
def delete_history_item(item_id: int, current_user: database.User = Depends(auth.get_current_user), db: Session = Depends(database.get_db)):
    """Delete a specific history record for the authenticated user."""
    db_item = db.query(database.History).filter(
        database.History.id == item_id,
        database.History.user_id == current_user.id
    ).first()
    
    if not db_item:
        raise HTTPException(status_code=404, detail="Record not found")
    
    db.delete(db_item)
    db.commit()
    return {"message": "Record deleted successfully"}

@app.delete("/history")
def clear_user_history(current_user: database.User = Depends(auth.get_current_user), db: Session = Depends(database.get_db)):
    """Clear all history for the authenticated user."""
    db.query(database.History).filter(database.History.user_id == current_user.id).delete()
    db.commit()
    return {"message": "All history cleared"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
