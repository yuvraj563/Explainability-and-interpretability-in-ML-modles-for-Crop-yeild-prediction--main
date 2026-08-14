import requests
import json
import base64

BASE_URL = "http://localhost:8001"

def log(msg, status="INFO"):
    print(f"[{status}] {msg}")

def test_metadata():
    try:
        res = requests.get(f"{BASE_URL}/metadata")
        if res.status_code == 200:
            data = res.json()
            if "Crop_Type" in data and len(data["Crop_Type"]) > 0:
                log("Metadata Endpoint: PASS (Crops loaded)", "SUCCESS")
                return True
            else:
                log("Metadata Endpoint: FAIL (Empty Crops)", "ERROR")
        else:
            log(f"Metadata Endpoint: FAIL (Status {res.status_code})", "ERROR")
    except Exception as e:
        log(f"Metadata Endpoint: FAIL (Connection Error: {e})", "CRITICAL")
    return False

def test_prediction():
    payload = {
        "Crop": "Rice",
        "Season": "Kharif",
        "State": "Maharashtra",
        "Area": 10.0,
        "Temperature": 25.0,
        "Annual_Rainfall": 1000.0,
        "Fertilizer": 120.0,
        "Pesticide": 10.0,
        "Crop_Year": 2024,
        "Soil_Type": "Clay",
        "Soil_pH": 6.5
    }
    try:
        res = requests.post(f"{BASE_URL}/predict", json=payload)
        if res.status_code == 200:
            data = res.json()
            if "predicted_yield" in data:
                log(f"Yield Prediction: PASS ({data['predicted_yield']} tonnes/ha)", "SUCCESS")
                return True
            else:
                log("Yield Prediction: FAIL (Missing 'predicted_yield')", "ERROR")
        else:
             # It might fail if model not loaded (mock shouldn't fail though, but api.py calls predict)
             # Wait, api.py raises 503 if model not loaded.
             if res.status_code == 503:
                 log("Yield Prediction: WARNING (Model not loaded - XGBoost missing?)", "WARN")
             else:
                 log(f"Yield Prediction: FAIL (Status {res.status_code} - {res.text})", "ERROR")
    except Exception as e:
        log(f"Yield Prediction: FAIL ({e})", "ERROR")
    return False

def test_disease_mock():
    # Test Fallback Logic
    payload = {
        "symptoms": "yellow leaves",
        "crop": "Cotton",
        "has_image": False
    }
    try:
        res = requests.post(f"{BASE_URL}/disease_detection", json=payload)
        if res.status_code == 200:
            data = res.json()
            if "Nitrogen Deficiency" in data['diagnosis']:
                log("Disease (Mock/Text): PASS", "SUCCESS")
                return True
            else:
                 log(f"Disease (Mock/Text): FAIL (Unexpected diagnosis: {data['diagnosis']})", "ERROR")
        else:
            log(f"Disease (Mock/Text): FAIL (Status {res.status_code})", "ERROR")
    except Exception as e:
        log(f"Disease (Mock/Text): FAIL ({e})", "ERROR")
    return False

def test_disease_real_sim():
    # Test Real AI Logic path (sending filename)
    # We can't easily send 'file_content' in this simple script without a real base64 string,
    # but we can check if the API accepts the payload structure.
    # Let's try sending a tiny base64
    tiny_b64 = "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA" # 1x1 pixel
    payload = {
        "symptoms": "",
        "crop": "Cotton",
        "has_image": True,
        "filename": "test.jpg",
        "file_content": tiny_b64
    }
    try:
        res = requests.post(f"{BASE_URL}/disease_detection", json=payload)
        if res.status_code == 200:
            data = res.json()
            # If Model is loaded, it should try to predict.
            # If checking logs, we'd see confidence.
            if "Confidence" in data['diagnosis'] or "AI Analysis" in data['treatment']:
                 log("Disease (Real AI): PASS (Confidence score returned)", "SUCCESS")
            else:
                 # It might fall back if model is None
                 log("Disease (Real AI): WARN (Fallback logic used - Model might not be loaded)", "WARN")
        else:
             log(f"Disease (Real AI): FAIL (Status {res.status_code})", "ERROR")
    except Exception as e:
        log(f"Disease (Real AI): FAIL ({e})", "ERROR")

def test_chat():
    payload = {"message": "hello", "language": "en"}
    try:
        res = requests.post(f"{BASE_URL}/chat", json=payload)
        if res.status_code == 200:
            log("Chatbot: PASS", "SUCCESS")
        else:
            log(f"Chatbot: FAIL (Status {res.status_code})", "ERROR")
    except:
        log("Chatbot: FAIL", "ERROR")

if __name__ == "__main__":
    print("--- STARTING E-KISAN SYSTEM HEALTH CHECK ---")
    test_metadata()
    test_prediction()
    test_disease_mock()
    test_disease_real_sim()
    test_chat()
    print("--- CHECK COMPLETE ---")
