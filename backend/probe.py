import urllib.request
import json
import time

time.sleep(3)
for attempt in range(5):
    try:
        with urllib.request.urlopen("http://127.0.0.1:8008/api/health", timeout=3) as res:
            data = json.loads(res.read().decode())
            print("HEALTH RESPONSE:", data)
            break
    except Exception as e:
        print(f"Attempt {attempt+1} waiting: {e}")
        time.sleep(1)

with urllib.request.urlopen("http://127.0.0.1:8008/api/auth/network-info", timeout=3) as res:
    net_data = json.loads(res.read().decode())
    print("NETWORK INFO:", net_data)
