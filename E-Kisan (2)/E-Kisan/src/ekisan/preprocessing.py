import pandas as pd
import numpy as np
from sklearn.preprocessing import StandardScaler, OneHotEncoder, MinMaxScaler
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
import joblib
from .config import ARTIFACTS_DIR
from .utils import get_logger

logger = get_logger(__name__)

def get_preprocessor(categorical_features, numerical_features):
    """
    Creates a preprocessor pipeline for tabular data.
    """
    numeric_transformer = Pipeline(steps=[
        ('scaler', StandardScaler())
    ])

    categorical_transformer = Pipeline(steps=[
        ('onehot', OneHotEncoder(handle_unknown='ignore', sparse_output=False))
    ])

    preprocessor = ColumnTransformer(
        transformers=[
            ('num', numeric_transformer, numerical_features),
            ('cat', categorical_transformer, categorical_features)
        ]
    )
    return preprocessor

def create_sequences(df: pd.DataFrame, target_col: str, seq_len: int = 3, group_cols: list = None) -> tuple:
    """
    Creates sequences for LSTM model.
    Assumes data is sorted by time.
    """
    X_seq = []
    y_seq = []
    
    if group_cols:
        # Group by State, Crop, Season to avoid jumping gaps
        grouped = df.groupby(group_cols)
        for name, group in grouped:
            # Sort by year just in case
            group = group.sort_values('Crop_Year')
            data_values = group.drop(columns=[target_col]).values # CAUTION: Needs to match features used
            target_values = group[target_col].values
            
            if len(group) <= seq_len:
                continue
                
            for i in range(len(group) - seq_len):
                X_seq.append(data_values[i:i+seq_len])
                y_seq.append(target_values[i+seq_len])
                
    else:
        # Simple sliding window without grouping (less accurate for multi-entity data)
        data_values = df.drop(columns=[target_col]).values
        target_values = df[target_col].values
        for i in range(len(df) - seq_len):
            X_seq.append(data_values[i:i+seq_len])
            y_seq.append(target_values[i+seq_len])
            
    return np.array(X_seq), np.array(y_seq)

def save_preprocessor(preprocessor, name="preprocessor_v3.joblib"):
    path = ARTIFACTS_DIR / name
    joblib.dump(preprocessor, path)
    logger.info(f"Preprocessor saved to {path}")

def load_preprocessor(name="preprocessor_v3.joblib"):
    path = ARTIFACTS_DIR / name
    if not path.exists():
        raise FileNotFoundError(f"{path} not found")
    return joblib.load(path)
