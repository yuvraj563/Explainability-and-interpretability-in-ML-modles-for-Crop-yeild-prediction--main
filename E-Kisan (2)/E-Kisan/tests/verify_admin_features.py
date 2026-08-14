import requests
import random
import string

BASE_URL = "http://localhost:8001"

def random_string(length=8):
    return ''.join(random.choices(string.ascii_letters + string.digits, k=length))

def create_user(role="user"):
    username = f"test_{role}_{random_string()}"
    password = "password123"
    email = f"{username}@example.com"
    
    print(f"Creating {role}: {username}...")
    resp = requests.post(f"{BASE_URL}/register", json={
        "username": username,
        "password": password,
        "email": email,
        "role": role
    })
    if resp.status_code != 200:
        print(f"Failed to register: {resp.text}")
        return None, None
    token = resp.json()["access_token"]
    return username, token

def test_admin_features():
    print("--- Starting Verification ---")
    
    # 1. Create Farmer
    farmer_user, farmer_token = create_user("user")
    if not farmer_token: return

    # 2. Make Prediction as Farmer
    print("Making prediction...")
    headers = {"Authorization": f"Bearer {farmer_token}"}
    pred_data = {
        "Crop": "Wheat",
        "Season": "Rabi",
        "State": "Punjab",
        "Area": 2.5,
        "Temperature": 20.0,
        "Annual_Rainfall": 600.0,
        "Fertilizer": 120.0,
        "Pesticide": 30.0,
        "Crop_Year": 2024
    }
    
    # We need to make sure the endpoint uses current_user to save to DB
    resp = requests.post(f"{BASE_URL}/predict", json=pred_data, headers=headers)
    if resp.status_code != 200:
        print(f"Prediction failed: {resp.text}")
        return
    print("Prediction successful and should be saved to DB.")

    # 3. Create Admin
    admin_user, admin_token = create_user("admin")
    if not admin_token: return
    
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # 4. Check Admin Dashboard for Farmer Activity
    print("Checking Admin Dashboard...")
    resp = requests.get(f"{BASE_URL}/admin/dashboard", headers=admin_headers)
    if resp.status_code != 200:
        print(f"Admin dashboard failed: {resp.text}")
        return
    
    data = resp.json()
    farmers = data["farmers"]
    target_farmer = next((f for f in farmers if f["username"] == farmer_user), None)
    
    if target_farmer:
        print(f"Found farmer {farmer_user} in dashboard.")
        print(f"Prediction count: {target_farmer['predictions']}")
        if target_farmer['predictions'] > 0:
            print("✅ Persistence Verified: Prediction count > 0")
        else:
            print("❌ Persistence Failed: Prediction count is 0")
    else:
        print(f"❌ Farmer {farmer_user} not found in admin dashboard.")

    # 5. Get Farmer History as Admin
    print(f"Fetching history for user ID {target_farmer['id']}...")
    resp = requests.get(f"{BASE_URL}/admin/user/{target_farmer['id']}/history", headers=admin_headers)
    history = resp.json()
    if len(history) > 0:
        print(f"✅ History Fetch Verified: Found {len(history)} records.")
        item_id = history[0]["id"]
        
        # 6. Delete History Item
        print(f"Deleting history item {item_id}...")
        resp = requests.delete(f"{BASE_URL}/admin/history/{item_id}", headers=admin_headers)
        if resp.status_code == 200:
            print("✅ Delete Verified: Record deleted.")
            
            # Verify it's gone
            resp = requests.get(f"{BASE_URL}/admin/user/{target_farmer['id']}/history", headers=admin_headers)
            new_history = resp.json()
            if len(new_history) == len(history) - 1:
                 print("✅ Confirmation: Record actually removed from DB.")
            else:
                 print("❌ Delete Logic Error: Record still exists.")
        else:
            print(f"❌ Delete Failed: {resp.text}")
    else:
        print("❌ History Fetch Failed: No records found.")

if __name__ == "__main__":
    test_admin_features()
