import sys
from pathlib import Path
# Add project root to sys.path
file_path = Path(__file__).resolve()
root_path = file_path.parent.parent.parent
if str(root_path) not in sys.path:
    sys.path.append(str(root_path))

import pandas as pd
import numpy as np
import joblib
import json
import logging
import traceback
import matplotlib.pyplot as plt

# Models
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
import xgboost as xgb
import lightgbm as lgb
from catboost import CatBoostRegressor
from sklearn.ensemble import VotingRegressor

import shap

try:
    from src.ekisan.config import DATA_DIR, MODELS_DIR, ARTIFACTS_DIR, TARGET_COL, PROJECT_ROOT
    from src.ekisan.preprocessing import get_preprocessor, save_preprocessor
    from src.ekisan.utils import get_logger
except ImportError:
    # Fallback if run directly inside folder
    from config import DATA_DIR, MODELS_DIR, ARTIFACTS_DIR, TARGET_COL, PROJECT_ROOT
    from preprocessing import get_preprocessor, save_preprocessor
    from utils import get_logger

logger = get_logger(__name__)

# Config
DATA_PATH = PROJECT_ROOT / "data" / "synthetic_crop.xlsx"
METRICS_PATH = ARTIFACTS_DIR / "metrics.json"
SHAP_PLOT_PATH = ARTIFACTS_DIR / "shap_summary.png"

# Realistic Max Yields (t/ha) guide for normalization
# If a crop isn't listed, it defaults to a generic grain logic
REALISTIC_LIMITS = {
    'Arhar': 2.0, 'Bajra': 3.5, 'Castor seed': 2.0, 'Coriander': 1.5, 
    'Cotton(lint)': 1.5, 'Gram': 2.5, 'Groundnut': 3.5, 'Guar seed': 1.5,
    'Jowar': 4.0, 'Linseed': 1.5, 'Maize': 8.0, 'Masoor': 2.0,
    'Moong(Green Gram)': 1.5, 'Moth': 1.0, 'Niger seed': 1.0, 
    'Onion': 25.0, 'Other  Rabi pulses': 2.0, 'Other Cereals': 3.0,
    'Other Kharif pulses': 2.0, 'Potato': 30.0, 'Ragi': 3.0,
    'Rapeseed &Mustard': 2.5, 'Rice': 7.0, 'Sesamum': 1.0, 'Small millets': 2.0,
    'Soyabean': 4.0, 'Sugarcane': 120.0, 'Sunflower': 2.5, 'Tobacco': 3.0,
    'Turmeric': 6.0, 'Urad': 1.5, 'Wheat': 6.0, 'Banana': 40.0, 'Coconut': 15.0
}

class MultiModelTrainer:
    def __init__(self):
        self.models = {}
        self.metrics = {}
        self.best_model_name = ""
        
    def load_and_prep_data(self):
        logger.info(f"Loading data from {DATA_PATH}...")
        try:
            df = pd.read_excel(DATA_PATH)
        except Exception as e:
            logger.error(f"Failed to read excel, trying CSV... {e}")
            df = pd.read_csv(DATA_PATH.with_suffix('.csv'))
            
        logger.info(f"Dataset shape: {df.shape}")
        
        # --- FEATURE ENGINEERING ---
        # Map State to Region (Consistent with API)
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
        # Overwrite Region with consistent mapping
        df['Region'] = df['State'].map(state_to_region).fillna('Central')

        # --- REALISM CORRECTION (Phase 7.1) ---
        # The synthetic data has inflated yields (e.g. Arhar ~150 t/ha). 
        # We must normalize this to realistic Indian farming standards.
        if 'Production_Tonnes' in df.columns and 'Area_Hectare' in df.columns:
            logger.info("Recalculating and Normalizing Yields...")
            df['Raw_Yield'] = df['Production_Tonnes'] / df['Area_Hectare']
            
            def normalize_yield(row):
                crop = row['Crop_Type']
                raw_y = row['Raw_Yield']
                
                # Get realistic ceiling
                target_max = REALISTIC_LIMITS.get(crop, 5.0) # Default 5 t/ha
                
                # If the data is garbage (too high), scale it down
                # We assume the relative differences in the data are valid (better soil = higher yield),
                # but the absolute numbers are wrong.
                # Find the max observed for this crop in this dataset to scale simple normalization
                # For simplicity in this row-wise op, we'll just log-scale or cap it smartly.
                
                # Simple Logic: Map [0, 500] -> [0, target_max]
                # Assuming max raw yield is around 500 based on analysis
                SCALING_FACTOR = target_max / 300.0 
                
                realistic_y = raw_y * SCALING_FACTOR
                
                # Hard Cap to prevent any overflow
                return min(realistic_y, target_max * 1.5)

            df['Realistic_Yield'] = df.apply(normalize_yield, axis=1)
            actual_target = 'Realistic_Yield'
        else:
             # Fallback: Just divide target by 100 if it exists
             if TARGET_COL in df.columns:
                  df['Realistic_Yield'] = df[TARGET_COL] / 50.0
                  actual_target = 'Realistic_Yield'
             else:
                  raise ValueError("Cannot calculate yield. Missing columns.")

        # Drop potential leaks and the inflated old yield columns
        # CRITICAL FIX: Must drop 'Raw_Yield' as it is a direct proxy for the target (Leakage)
        drop_cols = ["Cost_of_Cultivation", "Cost_of_Production", "Production", "Production_Tonnes", "Yield", "Yield_Tonnes_per_Hectare", "Raw_Yield"] 
        X = df.drop(columns=[col for col in drop_cols + [actual_target] if col in df.columns])
        
        logger.info(f"Training Features (X) columns: {X.columns.tolist()}")
        if 'Raw_Yield' in X.columns:
             logger.error("CRITICAL: Raw_Yield is STILL in X! Drop failed.")
        
        # Force float conversion for Target
        y = df[actual_target].astype(float)
        
        # Preprocessing - Auto-detect categorical vs numerical
        self.cat_cols = [c for c in X.columns if X[c].dtype == 'object' or X[c].dtype.name == 'category']
        self.num_cols = [c for c in X.columns if c not in self.cat_cols]
        
        logger.info(f"Categorical columns: {self.cat_cols}")
        logger.info(f"Numerical columns: {self.num_cols}")
        
        self.preprocessor = get_preprocessor(self.cat_cols, self.num_cols)
        
        # Split (Use larger training set for big data)
        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.15, random_state=42)
        
        self.X_train_raw = X_train # Store for SHAP (linear explainer needs it if used)
        
        # GUARD: Explicitly drop Raw_Yield if it snuck in
        if 'Raw_Yield' in X_train.columns:
            logger.warning("Guard triggered: Dropping Raw_Yield from X_train")
            X_train = X_train.drop(columns=['Raw_Yield'])
        if 'Raw_Yield' in X_test.columns:
            X_test = X_test.drop(columns=['Raw_Yield'])

        # Fit Transform
        logger.info("Fitting preprocessor...")
        self.X_train_proc = self.preprocessor.fit_transform(X_train)
        
        # DEBUG LOG START
        try:
             # Check what features the preprocessor thinks it has
             if hasattr(self.preprocessor, 'transformers_'):
                 for name, trans, cols in self.preprocessor.transformers_:
                     logger.info(f"Transformer {name} uses columns: {cols}")
        except Exception as e:
             logger.error(f"Failed to log transformers: {e}")
        # DEBUG LOG END

        self.X_test_proc = self.preprocessor.transform(X_test)
        
        self.y_train = y_train
        self.y_test = y_test
        
        # Save Preprocessor and Metadata
        save_preprocessor(self.preprocessor)
        self.save_metadata(df)
        
    def save_metadata(self, df):
        metadata = {}
        for col in self.cat_cols:
            if col in df.columns:
                metadata[col] = sorted(df[col].unique().tolist())
        
        with open(ARTIFACTS_DIR / "metadata.json", "w") as f:
            json.dump(metadata, f, indent=4)
        logger.info(f"Saved metadata to {ARTIFACTS_DIR / 'metadata.json'}")

    def evaluate(self, y_true, y_pred, name):
        rmse = np.sqrt(mean_squared_error(y_true, y_pred))
        mae = mean_absolute_error(y_true, y_pred)
        r2 = r2_score(y_true, y_pred)
        logger.info(f"[{name}] RMSE: {rmse:.4f}, MAE: {mae:.4f}, R2: {r2:.4f}")
        return {"RMSE": round(rmse, 4), "MAE": round(mae, 4), "R2": round(r2, 4)}

    def train_models(self):
        # 1. XGBoost (Tuned for interactions)
        logger.info("Training XGBoost...")
        # Reduce n_estimators if it fails, but 500 should be fine
        xgb_model = xgb.XGBRegressor(
            n_estimators=500, 
            learning_rate=0.05, 
            max_depth=8, 
            subsample=0.8,
            colsample_bytree=0.8,
            random_state=42, 
            n_jobs=-1
        )
        xgb_model.fit(self.X_train_proc, self.y_train)
        
        name = 'XGBoost'
        self.models[name] = xgb_model
        self.metrics[name] = self.evaluate(self.y_test, xgb_model.predict(self.X_test_proc), name)
        
        # 2. CatBoost (Excellent for categoricals)
        logger.info("Training CatBoost...")
        cb_model = CatBoostRegressor(
            iterations=500,
            learning_rate=0.05,
            depth=8,
            verbose=False,
            random_seed=42
        )
        cb_model.fit(self.X_train_proc, self.y_train)
        name = 'CatBoost'
        self.models[name] = cb_model
        self.metrics[name] = self.evaluate(self.y_test, cb_model.predict(self.X_test_proc), name)

        # 3. LightGBM (Speed & Precision)
        logger.info("Training LightGBM...")
        lgb_model = lgb.LGBMRegressor(
            n_estimators=500,
            learning_rate=0.05,
            num_leaves=64,
            random_state=42,
            n_jobs=-1
        )
        lgb_model.fit(self.X_train_proc, self.y_train)
        name = 'LightGBM'
        self.models[name] = lgb_model
        self.metrics[name] = self.evaluate(self.y_test, lgb_model.predict(self.X_test_proc), name)

        # Determine Best Model
        best_name = max(self.metrics, key=lambda k: self.metrics[k]['R2'])
        self.best_model_name = best_name
        self.shap_model_name = best_name
        
        # Save a dedicated 'best_model.joblib' for API
        joblib.dump(self.models[best_name], MODELS_DIR / "best_model.joblib")
        logger.info(f"Deployed new best model: {best_name} to best_model.joblib")
            
        logger.info(f"Best Model: {self.best_model_name} (R2: {self.metrics[self.best_model_name]['R2']})")

    def save_artifacts(self):
        # Save all models
        for name, model in self.models.items():
            joblib.dump(model, MODELS_DIR / f"{name}.joblib")
            
        # Save Metrics
        with open(METRICS_PATH, "w") as f:
            json.dump(self.metrics, f, indent=4)
        logger.info(f"Metrics saved to {METRICS_PATH}")
        
    def generate_shap(self):
        logger.info(f"Generating SHAP plots using {self.shap_model_name}...")
        try:
            model = self.models[self.shap_model_name]
            
            # TreeExplainer works for XGB, LGBM, CatBoost
            explainer = shap.TreeExplainer(model)
                
            # Calculate SHAP values for a subset (speed)
            # Using 500 samples
            X_sample = self.X_train_proc[:500]
            
            # Convert sparse matrix to dense if needed for SHAP
            if hasattr(X_sample, "toarray"):
                X_sample = X_sample.toarray()
                
            shap_values = explainer.shap_values(X_sample)
            
            # Save Explainer
            joblib.dump(explainer, ARTIFACTS_DIR / "shap_explainer.joblib")
            
            # Recover Feature Names
            feat_names = self.num_cols
            if hasattr(self.preprocessor.named_transformers_['cat'], 'get_feature_names_out'):
                 feat_names += list(self.preprocessor.named_transformers_['cat'].get_feature_names_out(self.cat_cols))
            
            # Save Feature Names
            joblib.dump(feat_names, ARTIFACTS_DIR / "feature_names.joblib")
            
            # Generate Summary Plot
            plt.figure(figsize=(10, 6))
            if isinstance(shap_values, list): shap_values = shap_values[0]
            
            shap.summary_plot(shap_values, X_sample, feature_names=feat_names, show=False)
            plt.tight_layout()
            plt.savefig(SHAP_PLOT_PATH)
            plt.close()
            logger.info(f"SHAP summary plot saved to {SHAP_PLOT_PATH}")
        
        except Exception as e:
            logger.warning(f"SHAP failed: {e}")
            traceback.print_exc()

    def run(self):
        try:
            self.load_and_prep_data()
            self.train_models()
            self.save_artifacts()
            self.generate_shap()
        except Exception as e:
            logger.error(f"FATAL ERROR: {e}")
            traceback.print_exc()

if __name__ == "__main__":
    trainer = MultiModelTrainer()
    trainer.run()
