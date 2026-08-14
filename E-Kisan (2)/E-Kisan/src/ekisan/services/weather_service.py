import requests
from ..utils import get_logger
from ..config import OPENWEATHER_API_KEY

logger = get_logger(__name__)

def get_current_weather(lat=None, lon=None, city=None):
    """
    Fetches real weather data from OpenWeatherMap using coordinates or city name.
    """
    try:
        base_url = "http://api.openweathermap.org/data/2.5/weather"
        params = {
            "appid": OPENWEATHER_API_KEY,
            "units": "metric"
        }
        
        if lat and lon:
            params["lat"] = lat
            params["lon"] = lon
        elif city:
            params["q"] = city
        else:
            return None

        response = requests.get(base_url, params=params)
        
        if response.status_code == 200:
            data = response.json()
            return {
                "temperature": data['main']['temp'],
                "humidity": data['main']['humidity'],
                "description": data['weather'][0]['description'].title(),
                "rain_expected": data.get('rain', {}).get('1h', 0),
                "wind_speed": data['wind']['speed'],
                "city": data.get('name', 'Unknown Location'),
                "icon": data['weather'][0]['icon']
            }
        else:
            logger.error(f"Weather API error: {response.text}")
            return None

    except Exception as e:
        logger.error(f"Weather service exception: {e}")
        return None
