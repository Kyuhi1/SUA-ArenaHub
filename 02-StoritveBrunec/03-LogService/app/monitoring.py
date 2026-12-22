import os
import threading
import time

import httpx

APPLICATION = "BrunecLogService"
HEARTBEAT_URLS = [os.getenv(name) for name in ("HEARTBEAT_URL_KUHAR", "HEARTBEAT_URL_BEVC", "HEARTBEAT_URL_BRUNEC")]
HEARTBEAT_INTERVAL = int(os.getenv("HEARTBEAT_INTERVAL_SECONDS", "30"))


def send_heartbeats():
    time.sleep(5)
    while True:
        start = time.time()
        try:
            response = httpx.get("http://localhost:8000/health", timeout=10)
            status = "UP" if response.status_code == 200 else "DOWN"
        except httpx.HTTPError:
            status = "DOWN"
        duration = int((time.time() - start) * 1000)

        for url in HEARTBEAT_URLS:
            if not url:
                continue
            try:
                body = {"imeStoritve": APPLICATION, "status": status, "odzivniCasMs": duration}
                httpx.post(url, json=body, timeout=10).raise_for_status()
            except httpx.HTTPError as e:
                print(f"Heartbeat ni poslan na {url}: {e}", flush=True)
        time.sleep(HEARTBEAT_INTERVAL)


def start_monitoring():
    threading.Thread(target=send_heartbeats, daemon=True).start()
