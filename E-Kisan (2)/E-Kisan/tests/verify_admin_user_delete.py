import requests
import sys

BASE_URL = "http://localhost:8001"

def test_delete_user():
    print("🚀 Starting Admin User Delete Test...")

    # 1. Register a test user to delete
    print("1. Registering 'user_to_delete'...")
    user_data = {
        "username": "delete_me_user",
        "email": "delete@example.com",
        "password": "password123",
        "full_name": "Delete Me",
        "role": "user"
    }
    try:
        r = requests.post(f"{BASE_URL}/register", json=user_data)
        if r.status_code == 200:
            print("   ✅ User created successfully.")
        elif r.status_code == 400 and "already registered" in r.text:
            print("   ⚠️ User already exists, proceeding...")
        else:
            print(f"   ❌ User registration failed: {r.text}")
            sys.exit(1)
    except Exception as e:
        print(f"   ❌ Connection failed: {e}")
        sys.exit(1)

    # 2. Login as this user to get ID and create history (simulated)
    print("\n2. Logging in as 'delete_me_user'...")
    r = requests.post(f"{BASE_URL}/token", data={"username": "delete_me_user", "password": "password123"})
    if r.status_code != 200:
        print(f"   ❌ Login failed: {r.text}")
        sys.exit(1)
    
    user_token = r.json()["access_token"]
    
    # Get User ID
    headers = {"Authorization": f"Bearer {user_token}"}
    r = requests.get(f"{BASE_URL}/users/me", headers=headers)
    user_id = r.json()["id"]
    print(f"   ✅ User ID to delete: {user_id}")
    
    # Create a prediction to ensure history exists
    print("\n3. Creating a prediction (history)...")
    pred_data = {
        "State": "Maharashtra",
        "City": "Pune",
        "Crop": "Wheat",
        "Sowing_Time": "Winter",
        "Rainfall": 500.0,
        "Temperature": 25.0,
        "Nitrogen": 50.0,
        "Phosphorus": 50.0,
        "Soil_Type": "Loamy"
    }
    r = requests.post(f"{BASE_URL}/predict", json=pred_data, headers=headers)
    if r.status_code == 200:
        print("   ✅ Prediction created.")
    else:
        print(f"   ❌ Prediction failed: {r.text}")

    # 3. Login as Admin
    print("\n4. Logging in as Admin...")
    r = requests.post(f"{BASE_URL}/token", data={"username": "admin_user", "password": "adminpassword123"})
    if r.status_code != 200:
        print(f"   ❌ Admin login failed: {r.text}")
        # Try creating admin if not exists (handling edge case)
        print("   ⚠️ Attempting to create admin...")
        admin_data = {
            "username": "admin_user",
            "email": "admin@example.com",
            "password": "adminpassword123",
            "full_name": "Admin User",
            "role": "admin"
        }
        requests.post(f"{BASE_URL}/register", json=admin_data)
        r = requests.post(f"{BASE_URL}/token", data={"username": "admin_user", "password": "adminpassword123"})
        if r.status_code != 200:
           print(f"   ❌ Critical: Cannot login as admin even after creation attempt.")
           sys.exit(1)

    admin_token = r.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    print("   ✅ Admin logged in.")

    # 4. Delete the User
    print(f"\n5. Deleting User ID {user_id}...")
    r = requests.delete(f"{BASE_URL}/admin/user/{user_id}", headers=admin_headers)
    if r.status_code == 200:
        print("   ✅ Delete Request Successful.")
    else:
        print(f"   ❌ Delete Failed: {r.text}")
        sys.exit(1)

    # 5. Verify User is Gone
    print("\n6. Verifying User Deletion (via /admin/dashboard)...")
    r = requests.get(f"{BASE_URL}/admin/dashboard", headers=admin_headers)
    data = r.json()
    farmers = data["farmers"]
    
    found = any(f["id"] == user_id for f in farmers)
    if not found:
        print("   ✅ User is NOT in the dashboard list.")
    else:
        print("   ❌ User STILL EXISTS in dashboard list!")
        sys.exit(1)

    # 6. Verify User cannot login
    print("\n7. Verifying User cannot login...")
    r = requests.post(f"{BASE_URL}/token", data={"username": "delete_me_user", "password": "password123"})
    if r.status_code == 401: # or 404 depending on implementation, usually 401 for bad auth
        print("   ✅ Login failed as expected.")
    else:
        print(f"   ❌ Login Succeeded? Status: {r.status_code}")
        sys.exit(1)

    print("\n🎉 ALL TESTS PASSED: User deletion functional.")

if __name__ == "__main__":
    test_delete_user()
