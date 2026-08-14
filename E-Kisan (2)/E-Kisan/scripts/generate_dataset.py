"""
Generate a realistic synthetic crop yield dataset for E-Kisan.
Produces ~10,000 rows with Indian agricultural data patterns.
"""
import pandas as pd
import numpy as np
from pathlib import Path
import sys

# Add project root to path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

np.random.seed(42)

# Output path
OUTPUT_PATH = ROOT / "data" / "synthetic_crop.xlsx"

# === CONFIGURATION ===

STATES = [
    'Punjab', 'Haryana', 'Uttar Pradesh', 'Uttarakhand', 'Himachal Pradesh',
    'Jammu and Kashmir', 'Maharashtra', 'Gujarat', 'Rajasthan',
    'Andhra Pradesh', 'Karnataka', 'Kerala', 'Tamil Nadu', 'Telangana',
    'West Bengal', 'Bihar', 'Odisha', 'Jharkhand', 'Assam', 'Tripura',
    'Meghalaya', 'Manipur', 'Mizoram', 'Nagaland',
    'Madhya Pradesh', 'Chhattisgarh'
]

STATE_TO_REGION = {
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

CROPS = [
    'Arhar', 'Bajra', 'Barley', 'Cardamom', 'Castorseed', 'Chickpea',
    'Chillies', 'Cotton', 'Ginger', 'Groundnut', 'Jowar', 'Jute',
    'Maize', 'Onion', 'Other Cash Crops', 'Other Cereals', 'Other Fibre',
    'Other Fruits', 'Other Oilseeds', 'Other Pulses', 'Other Vegetables',
    'Potato', 'Rice', 'Soybean', 'Sugarcane', 'Sunflower', 'Turmeric', 'Wheat'
]

SEASONS = ['Kharif', 'Rabi', 'Summer', 'Winter', 'Autumn', 'Whole Year']
SOIL_TYPES = ['Loamy', 'Clay', 'Sandy', 'Silty']

# Crop-specific realistic parameters: (avg_yield_t/ha, optimal_temp, optimal_rainfall, preferred_seasons)
CROP_PARAMS = {
    'Rice':       {'yield': (3.0, 6.0), 'temp': (25, 35), 'rain': (1000, 2000), 'seasons': ['Kharif', 'Autumn']},
    'Wheat':      {'yield': (2.5, 5.5), 'temp': (15, 25), 'rain': (400, 800), 'seasons': ['Rabi', 'Winter']},
    'Maize':      {'yield': (2.0, 7.0), 'temp': (22, 33), 'rain': (500, 1200), 'seasons': ['Kharif', 'Rabi']},
    'Sugarcane':  {'yield': (50, 100), 'temp': (25, 38), 'rain': (1200, 2500), 'seasons': ['Whole Year']},
    'Cotton':     {'yield': (0.5, 1.2), 'temp': (25, 35), 'rain': (600, 1200), 'seasons': ['Kharif']},
    'Potato':     {'yield': (15, 28), 'temp': (15, 25), 'rain': (400, 800), 'seasons': ['Rabi', 'Winter']},
    'Onion':      {'yield': (10, 22), 'temp': (18, 30), 'rain': (400, 700), 'seasons': ['Rabi', 'Kharif']},
    'Groundnut':  {'yield': (1.0, 3.0), 'temp': (25, 35), 'rain': (500, 1000), 'seasons': ['Kharif']},
    'Soybean':    {'yield': (1.0, 3.5), 'temp': (22, 32), 'rain': (600, 1200), 'seasons': ['Kharif']},
    'Chickpea':   {'yield': (0.8, 2.2), 'temp': (15, 28), 'rain': (300, 700), 'seasons': ['Rabi']},
    'Bajra':      {'yield': (1.0, 3.0), 'temp': (28, 40), 'rain': (200, 600), 'seasons': ['Kharif', 'Summer']},
    'Jowar':      {'yield': (1.0, 3.5), 'temp': (25, 38), 'rain': (300, 800), 'seasons': ['Kharif', 'Rabi']},
    'Barley':     {'yield': (1.5, 4.0), 'temp': (12, 22), 'rain': (300, 600), 'seasons': ['Rabi', 'Winter']},
    'Arhar':      {'yield': (0.5, 1.8), 'temp': (22, 33), 'rain': (500, 1000), 'seasons': ['Kharif']},
    'Jute':       {'yield': (1.5, 3.5), 'temp': (25, 35), 'rain': (1200, 2000), 'seasons': ['Kharif']},
    'Sunflower':  {'yield': (0.8, 2.0), 'temp': (22, 32), 'rain': (400, 800), 'seasons': ['Kharif', 'Rabi']},
    'Turmeric':   {'yield': (2.0, 5.0), 'temp': (22, 32), 'rain': (800, 1500), 'seasons': ['Kharif']},
    'Ginger':     {'yield': (2.0, 4.5), 'temp': (22, 30), 'rain': (1200, 2000), 'seasons': ['Kharif']},
    'Cardamom':   {'yield': (0.1, 0.4), 'temp': (18, 28), 'rain': (1500, 3000), 'seasons': ['Kharif', 'Whole Year']},
    'Castorseed': {'yield': (0.5, 1.8), 'temp': (25, 38), 'rain': (400, 800), 'seasons': ['Kharif']},
    'Chillies':   {'yield': (1.0, 3.0), 'temp': (22, 35), 'rain': (500, 1000), 'seasons': ['Kharif', 'Rabi']},
    'Other Cash Crops':   {'yield': (1.5, 5.0), 'temp': (20, 32), 'rain': (500, 1200), 'seasons': ['Kharif', 'Rabi']},
    'Other Cereals':      {'yield': (1.0, 4.0), 'temp': (18, 30), 'rain': (400, 1000), 'seasons': ['Kharif', 'Rabi']},
    'Other Fibre':        {'yield': (0.8, 2.5), 'temp': (22, 34), 'rain': (500, 1000), 'seasons': ['Kharif']},
    'Other Fruits':       {'yield': (5.0, 15.0), 'temp': (22, 35), 'rain': (600, 1500), 'seasons': ['Kharif', 'Whole Year']},
    'Other Oilseeds':     {'yield': (0.5, 2.0), 'temp': (22, 33), 'rain': (400, 900), 'seasons': ['Kharif', 'Rabi']},
    'Other Pulses':       {'yield': (0.5, 1.8), 'temp': (18, 30), 'rain': (400, 800), 'seasons': ['Kharif', 'Rabi']},
    'Other Vegetables':   {'yield': (8.0, 20.0), 'temp': (18, 32), 'rain': (500, 1200), 'seasons': ['Kharif', 'Rabi', 'Summer']},
}


def generate_dataset(n_rows=10000):
    """Generate realistic synthetic crop yield data."""
    records = []
    
    for _ in range(n_rows):
        crop = np.random.choice(CROPS)
        params = CROP_PARAMS[crop]
        
        state = np.random.choice(STATES)
        region = STATE_TO_REGION[state]
        season = np.random.choice(params['seasons'])
        soil_type = np.random.choice(SOIL_TYPES)
        year = np.random.randint(2010, 2025)
        
        # Generate weather based on crop preferences with realistic noise
        temp = np.random.uniform(params['temp'][0] - 5, params['temp'][1] + 5)
        rain = np.random.uniform(params['rain'][0] * 0.5, params['rain'][1] * 1.3)
        humidity = np.clip(np.random.normal(65, 15), 20, 98)
        soil_ph = np.clip(np.random.normal(6.5, 1.0), 4.0, 9.0)
        
        # Farm inputs
        area = np.clip(np.random.lognormal(1.5, 1.0), 0.5, 500)
        fertilizer = np.clip(np.random.normal(120, 50), 10, 350)
        pesticide = np.clip(np.random.normal(5, 3), 0.1, 25)
        
        # === YIELD CALCULATION (realistic with agronomic logic) ===
        yield_range = params['yield']
        base_yield = np.random.uniform(yield_range[0], yield_range[1])
        
        # Temperature factor: penalize if outside optimal range
        opt_temp_low, opt_temp_high = params['temp']
        if temp < opt_temp_low:
            temp_factor = max(0.5, 1 - (opt_temp_low - temp) * 0.03)
        elif temp > opt_temp_high:
            temp_factor = max(0.5, 1 - (temp - opt_temp_high) * 0.04)
        else:
            temp_factor = 1.0 + np.random.uniform(0, 0.1)
        
        # Rainfall factor
        opt_rain_low, opt_rain_high = params['rain']
        if rain < opt_rain_low * 0.7:
            rain_factor = max(0.4, rain / (opt_rain_low * 0.7))
        elif rain > opt_rain_high * 1.3:
            rain_factor = max(0.6, 1 - (rain - opt_rain_high * 1.3) / 2000)
        else:
            rain_factor = 1.0 + np.random.uniform(0, 0.08)
        
        # Soil factor
        soil_factors = {'Loamy': 1.1, 'Clay': 0.95, 'Sandy': 0.85, 'Silty': 1.0}
        soil_factor = soil_factors[soil_type]
        
        # Fertilizer factor (diminishing returns)
        fert_factor = min(1.2, 0.7 + (fertilizer / 200) * 0.5)
        
        # pH factor (most crops prefer 6.0-7.5)
        if 5.5 <= soil_ph <= 7.5:
            ph_factor = 1.0
        else:
            ph_factor = max(0.7, 1 - abs(soil_ph - 6.5) * 0.08)
        
        # Final yield with noise
        final_yield = base_yield * temp_factor * rain_factor * soil_factor * fert_factor * ph_factor
        final_yield = max(0.05, final_yield * np.random.uniform(0.9, 1.1))
        
        # Production = Yield * Area
        production = final_yield * area
        
        records.append({
            'Year': year,
            'Crop_Type': crop,
            'Season': season,
            'State': state,
            'Region': region,
            'Area_Hectare': round(area, 2),
            'Production_Tonnes': round(production, 2),
            'Yield_Tonnes_per_Hectare': round(final_yield, 4),
            'Temperature(°C)': round(temp, 1),
            'Rainfall(mm)': round(rain, 1),
            'Humidity(%)': round(humidity, 1),
            'Soil_pH': round(soil_ph, 2),
            'Fertilizer(kg/acre)': round(fertilizer, 1),
            'Pesticide(kg/acre)': round(pesticide, 2),
            'Soil_Type': soil_type,
        })
    
    df = pd.DataFrame(records)
    
    # Ensure output directory exists
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    
    # Save as Excel
    df.to_excel(OUTPUT_PATH, index=False)
    print(f"[OK] Dataset generated: {OUTPUT_PATH}")
    print(f"   Shape: {df.shape}")
    print(f"   Crops: {df['Crop_Type'].nunique()}")
    print(f"   States: {df['State'].nunique()}")
    print(f"   Years: {df['Year'].min()} - {df['Year'].max()}")
    print(f"   Yield range: {df['Yield_Tonnes_per_Hectare'].min():.2f} - {df['Yield_Tonnes_per_Hectare'].max():.2f} t/ha")
    print(f"\nSample:\n{df.head()}")
    return df


if __name__ == "__main__":
    generate_dataset()
