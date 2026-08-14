"""Quick train script - trains models and saves them fast."""
import sys, os
sys.path.insert(0, '.')
os.environ['PYTHONIOENCODING'] = 'utf-8'

import pandas as pd
import numpy as np
import joblib
import json
from pathlib import Path

from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
import xgboost as xgb
import lightgbm as lgb

from src.ekisan.config import DATA_DIR, MODELS_DIR, ARTIFACTS_DIR, PROJECT_ROOT
from src.ekisan.preprocessing import get_preprocessor, save_preprocessor

print("=== Quick Train Script ===", flush=True)

DATA_PATH = PROJECT_ROOT / "data" / "synthetic_crop.xlsx"
if not DATA_PATH.exists():
    DATA_PATH = DATA_PATH.with_suffix('.csv')

print(f"Loading data from {DATA_PATH}...", flush=True)
if DATA_PATH.suffix == '.xlsx':
    df = pd.read_excel(DATA_PATH)
else:
    df = pd.read_csv(DATA_PATH)
print(f"Dataset shape: {df.shape}", flush=True)

# State to Region mapping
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
df['Region'] = df['State'].map(state_to_region).fillna('Central')

# Target: use Yield column directly or calculate
if 'Yield_Tonnes_per_Hectare' in df.columns:
    target_col = 'Yield_Tonnes_per_Hectare'
elif 'Production_Tonnes' in df.columns and 'Area_Hectare' in df.columns:
    df['Yield_Tonnes_per_Hectare'] = df['Production_Tonnes'] / df['Area_Hectare']
    target_col = 'Yield_Tonnes_per_Hectare'
else:
    raise ValueError("Cannot find yield column")

y = df[target_col].astype(float)

# Drop target and leaky columns
drop_cols = ["Cost_of_Cultivation", "Cost_of_Production", "Production", 
             "Production_Tonnes", "Yield", "Yield_Tonnes_per_Hectare", "Raw_Yield"]
X = df.drop(columns=[c for c in drop_cols if c in df.columns])

# Detect column types
cat_cols = [c for c in X.columns if X[c].dtype == 'object' or X[c].dtype.name == 'category']
num_cols = [c for c in X.columns if c not in cat_cols]
print(f"Features: {len(cat_cols)} categorical, {len(num_cols)} numerical", flush=True)

# Preprocessor
preprocessor = get_preprocessor(cat_cols, num_cols)

# Split
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.15, random_state=42)

# Fit
print("Fitting preprocessor...", flush=True)
X_train_proc = preprocessor.fit_transform(X_train)
X_test_proc = preprocessor.transform(X_test)

# Save preprocessor
save_preprocessor(preprocessor)

# Save metadata
metadata = {}
for col in cat_cols:
    if col in df.columns:
        metadata[col] = sorted(df[col].unique().tolist())
with open(ARTIFACTS_DIR / "metadata.json", "w") as f:
    json.dump(metadata, f, indent=4)
print("Metadata saved.", flush=True)

# Train XGBoost (fast: 200 estimators)
print("Training XGBoost...", flush=True)
xgb_model = xgb.XGBRegressor(
    n_estimators=200, learning_rate=0.08, max_depth=6,
    subsample=0.8, colsample_bytree=0.8, random_state=42, n_jobs=-1
)
xgb_model.fit(X_train_proc, y_train)
xgb_pred = xgb_model.predict(X_test_proc)
xgb_r2 = r2_score(y_test, xgb_pred)
print(f"XGBoost R2: {xgb_r2:.4f}", flush=True)

# Train LightGBM (fast)
print("Training LightGBM...", flush=True)
lgb_model = lgb.LGBMRegressor(
    n_estimators=200, learning_rate=0.08, num_leaves=48,
    random_state=42, n_jobs=-1, verbose=-1
)
lgb_model.fit(X_train_proc, y_train)
lgb_pred = lgb_model.predict(X_test_proc)
lgb_r2 = r2_score(y_test, lgb_pred)
print(f"LightGBM R2: {lgb_r2:.4f}", flush=True)

# Pick best
metrics = {
    "XGBoost": {
        "RMSE": round(float(np.sqrt(mean_squared_error(y_test, xgb_pred))), 4),
        "MAE": round(float(mean_absolute_error(y_test, xgb_pred)), 4),
        "R2": round(float(xgb_r2), 4)
    },
    "LightGBM": {
        "RMSE": round(float(np.sqrt(mean_squared_error(y_test, lgb_pred))), 4),
        "MAE": round(float(mean_absolute_error(y_test, lgb_pred)), 4),
        "R2": round(float(lgb_r2), 4)
    }
}

best_name = "XGBoost" if xgb_r2 >= lgb_r2 else "LightGBM"
best_model = xgb_model if best_name == "XGBoost" else lgb_model
print(f"Best model: {best_name}", flush=True)

# Save models
MODELS_DIR.mkdir(parents=True, exist_ok=True)
joblib.dump(xgb_model, MODELS_DIR / "XGBoost.joblib")
joblib.dump(lgb_model, MODELS_DIR / "LightGBM.joblib")
joblib.dump(best_model, MODELS_DIR / "best_model.joblib")
print("Models saved.", flush=True)

# Save metrics
with open(ARTIFACTS_DIR / "metrics.json", "w") as f:
    json.dump(metrics, f, indent=4)

# SHAP
print("Generating SHAP...", flush=True)
try:
    import shap
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    
    explainer = shap.TreeExplainer(best_model)
    X_sample = X_train_proc[:300]
    if hasattr(X_sample, "toarray"):
        X_sample = X_sample.toarray()
    shap_values = explainer.shap_values(X_sample)
    
    joblib.dump(explainer, ARTIFACTS_DIR / "shap_explainer.joblib")
    
    feat_names = list(num_cols)
    if hasattr(preprocessor.named_transformers_['cat'], 'get_feature_names_out'):
        feat_names += list(preprocessor.named_transformers_['cat'].get_feature_names_out(cat_cols))
    joblib.dump(feat_names, ARTIFACTS_DIR / "feature_names.joblib")
    
    plt.figure(figsize=(10, 6))
    if isinstance(shap_values, list):
        shap_values = shap_values[0]
    shap.summary_plot(shap_values, X_sample, feature_names=feat_names, show=False)
    plt.tight_layout()
    plt.savefig(ARTIFACTS_DIR / "shap_summary.png")
    plt.close()
    print("SHAP saved.", flush=True)
except Exception as e:
    print(f"SHAP failed (non-critical): {e}", flush=True)

print("=== TRAINING COMPLETE ===", flush=True)
