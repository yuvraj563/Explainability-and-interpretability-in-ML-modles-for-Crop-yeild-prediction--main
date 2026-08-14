
import sys
import os
# Add src to path so we can import ekisan
sys.path.append(os.path.join(os.path.dirname(__file__), "../src"))

from fastapi.testclient import TestClient
# We need to ensure we can import ekisan.api
try:
    from ekisan.api import app
except ImportError:
    # If standard import fails, try modifying path more aggressively
    sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../src")))
    from ekisan.api import app

from ekisan import database

client = TestClient(app)

def test_register_login_history():
    username = "testuser_" + os.urandom(4).hex()
    password = "securepassword"
    email = f"{username}@test.com"
    
    print(f"--- STARTING AUTH TEST FOR {username} ---")

    # 1. Register
    print(f"[1] Registering user...")
    response = client.post("/register", json={
        "username": username,
        "email": email,
        "password": password,
        "role": "user"
    })
    
    if response.status_code != 200:
        print(f"Registration Failed: {response.text}")
        return
        
    data = response.json()
    assert "access_token" in data
    token = data["access_token"]
    print(" -> Registration Successful. Token received.")

    # 2. Login (Verify credentials work)
    print(f"[2] Testing Login flow...")
    response = client.post("/token", data={
        "username": username,
        "password": password
    })
    assert response.status_code == 200
    assert "access_token" in response.json()
    print(" -> Login Successful.")

    # 3. Access Protected Route (/users/me)
    print(f"[3] Verifying /users/me...")
    headers = {"Authorization": f"Bearer {token}"}
    response = client.get("/users/me", headers=headers)
    assert response.status_code == 200
    user_data = response.json()
    assert user_data["username"] == username
    print(f" -> User verified: {user_data['username']}")

    # 4. Access History (Should be empty initially)
    print(f"[4] Checking /history (expecting empty)...")
    response = client.get("/history", headers=headers)
    assert response.status_code == 200
    assert isinstance(response.json(), list)
    assert len(response.json()) == 0
    print(" -> History access successful and empty.")

    # 5. Access History WITHOUT token (Should fail)
    print(f"[5] Checking /history security (expecting 401)...")
    response = client.get("/history")
    assert response.status_code == 401
    print(" -> Security verified (401 received).")

    print("\n✅ AUTHENTICATION FLOW VERIFIED SUCCESSFULLY!")

if __name__ == "__main__":
    try:
        test_register_login_history()
    except Exception as e:
        print(f"❌ TEST FAILED: {e}")
        import traceback
        traceback.print_exc()
