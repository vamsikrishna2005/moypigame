import subprocess
import sys
import time
import urllib.request
import json

proc = subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app", "--app-dir", "backend", "--host", "0.0.0.0", "--port", "8008"])
try:
    time.sleep(3)
    # 1. Test Health
    with urllib.request.urlopen("http://127.0.0.1:8008/api/health", timeout=5) as res:
        health = json.loads(res.read().decode())
        print("HEALTH OK:", health)
        assert health["status"] == "ok"

    # 2. Test Network Info
    with urllib.request.urlopen("http://127.0.0.1:8008/api/auth/network-info", timeout=5) as res:
        net = json.loads(res.read().decode())
        print("NETWORK INFO OK:", net)
        assert "web_url" in net

    # 3. Test Register
    req = urllib.request.Request(
        "http://127.0.0.1:8008/api/auth/register",
        data=json.dumps({"username": f"MobileUser_{int(time.time())}", "password": "PassWord123", "avatar": "👑 King"}).encode("utf-8"),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=5) as res:
        reg = json.loads(res.read().decode())
        print("REGISTER OK:", reg["user"]["username"], "Chips:", reg["user"]["chips"])

    # 4. Test Frontend HTML served
    with urllib.request.urlopen("http://127.0.0.1:8008/", timeout=5) as res:
        html = res.read().decode()
        print("FRONTEND SERVED OK:", "Royal Poker Arena" in html)
        assert "Royal Poker Arena" in html

    print("ALL LIVE TESTS PASSED SUCCESSFULLY!")
finally:
    proc.terminate()
