import requests
import json
import uuid

BASE_URL = "http://localhost:8001"

def test_admin_registration():
    # Use a fresh prefix to avoid any 'already registered' errors in the new DB
    unique_id = str(uuid.uuid4())[:8]
    username = f"admin_test_{unique_id}"
    email = f"{username}@example.com"
    password = "password123"

    # 1. Attempt admin registration WITHOUT code
    payload_no_code = {
        "username": username + "_no",
        "email": email,
        "password": password,
        "role": "admin"
    }
    print(f"Testing Admin Registration WITHOUT code for {username}_no...")
    response = requests.post(f"{BASE_URL}/register", json=payload_no_code)
    if response.status_code == 403:
        print("✅ Correctly rejected registration without code (403 Forbidden).")
    else:
        print(f"❌ FAILED: Registration without code returned {response.status_code}.")

    # 2. Attempt admin registration with WRONG code
    payload_wrong_code = {
        "username": username + "_wrong",
        "email": email,
        "password": password,
        "role": "admin",
        "admin_code": "wrong-secret-123"
    }
    print(f"\nTesting Admin Registration with WRONG code for {username}_wrong...")
    response = requests.post(f"{BASE_URL}/register", json=payload_wrong_code)
    if response.status_code == 403:
        print("✅ Correctly rejected registration with wrong code (403 Forbidden).")
    else:
        print(f"❌ FAILED: Registration with wrong code returned {response.status_code}.")

    # 3. Attempt admin registration with CORRECT code
    payload_correct_code = {
        "username": username + "_ok",
        "email": email,
        "password": password,
        "role": "admin",
        "admin_code": "ekisan-admin-2024"
    }
    print(f"\nTesting Admin Registration with CORRECT code for {username}_ok...")
    response = requests.post(f"{BASE_URL}/register", json=payload_correct_code)
    if response.status_code == 200:
        print("✅ Successfully registered admin with correct code!")
    else:
        print(f"❌ FAILED: Registration with correct code returned {response.status_code}.")
        print(response.text)

    # 4. Attempt normal user registration (should not need code)
    payload_user = {
        "username": username + "_user",
        "email": email,
        "password": password,
        "role": "user"
    }
    print(f"\nTesting Normal User Registration for {username}_user...")
    response = requests.post(f"{BASE_URL}/register", json=payload_user)
    if response.status_code == 200:
        print("✅ Successfully registered normal user.")
    else:
        print(f"❌ FAILED: Normal user registration returned {response.status_code}.")
        print(f"Error detail: {response.text}")

if __name__ == "__main__":
    test_admin_registration()
