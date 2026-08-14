import sys
import os

# Add src to path (going up from tests/ folder)
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'src')))

try:
    from ekisan.services.weather_service import get_current_weather
    from ekisan.config import OPENWEATHER_API_KEY
    
    print(f"Testing Weather API with key: {OPENWEATHER_API_KEY[:5]}...")
    
    # Test with a city
    weather = get_current_weather(city="Mumbai")
    
    if weather:
        print("✅ Weather API connectivity SUCCESS!")
        print(f"Details for Mumbai: {weather}")
    else:
        print("❌ Weather API connectivity FAILED!")
        
except Exception as e:
    print(f"❌ Error testing weather service: {e}")
