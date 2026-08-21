# How to Run E-Kisan Manually

## Option 1: One-Click Script (Windows)
Double-click the `start_ekisan.bat` file in this directory.

## Option 2: Manual Commands
Open two separate terminals in this folder:

### Terminal 1 (Backend)
```powershell
python -m uvicorn src.ekisan.api:app --host 0.0.0.0 --port 8001
```

### Terminal 2 (Frontend)
```powershell
cd E-Kisan\ui\ekisan-web
npm run dev
```

## Access
- **Frontend App**: [http://localhost:5173](http://localhost:5173) (or whatever port Vite displays)
- **Backend API Docs**: [http://localhost:8001/docs](http://localhost:8001/docs)

## Useful Scripts
The `scripts/` directory contains helper scripts to verify functionality:
- **Test Internal Logic**: `python scripts/test_internal_logic.py` - Runs prediction using the model directly (no API).
- **Test API Client**: `python scripts/test_api_client.py` - Sends a request to the running API (backend must be online).
