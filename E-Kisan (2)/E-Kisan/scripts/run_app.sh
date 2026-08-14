#!/bin/bash
uvicorn src.ekisan.api:app --host 0.0.0.0 --port 8001 &
streamlit run ui/app.py --server.port 8501 --server.address 0.0.0.0
