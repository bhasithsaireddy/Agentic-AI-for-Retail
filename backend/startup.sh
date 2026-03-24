#!/bin/bash
gunicorn -w 2 -k uvicorn.workers.UvicornWorker amazon_api:app --bind 0.0.0.0:${PORT:-8001}
