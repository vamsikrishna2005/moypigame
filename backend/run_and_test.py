import sys
import os
import threading
import time
import asyncio

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__))))

import uvicorn
from app.main import app
from verify_realtime import test_realtime_multiplayer

def main():
    print("Starting background uvicorn server on port 8008...", flush=True)
    config = uvicorn.Config(app, host="127.0.0.1", port=8008, log_level="warning")
    server = uvicorn.Server(config)
    t = threading.Thread(target=server.run, daemon=True)
    t.start()

    time.sleep(2)
    print("Server online. Running realtime verification test suite...", flush=True)

    try:
        asyncio.run(test_realtime_multiplayer())
        print("\n==========================================", flush=True)
        print(" SUCCESS: ALL REALTIME MULTIPLAYER FLOWS VERIFIED!", flush=True)
        print("==========================================", flush=True)
    finally:
        server.should_exit = True

if __name__ == "__main__":
    main()
