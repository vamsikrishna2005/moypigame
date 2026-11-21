# 🚀 Royal Poker Arena — Cloud Deployment Guide

Royal Poker Arena is packaged as a **unified full-stack application**. A single Docker container or cloud service serves:
- ♠️ The **React + TypeScript + Tailwind** mobile-responsive frontend.
- ⚡ The **FastAPI + Uvicorn** game engine & REST API.
- 🔄 **Real-Time WebSockets** for instant multiplayer action across devices.
- 💾 Built-in **Player Profiles, Login, and Stats** database.

---

## Option 1: 1-Click Deploy on Render.com (Recommended Free Hosting)

[Render](https://render.com) provides free web service hosting with automatic HTTPS, WebSocket support, and Docker container support.

### Steps:
1. Push this project to your GitHub account:
   ```bash
   git remote add origin https://github.com/YOUR_USERNAME/royal-poker-arena.git
   git branch -M main
   git push -u origin main
   ```
2. Go to [dashboard.render.com](https://dashboard.render.com) and click **"New +" → "Web Service"** (or **"Blueprint"**).
3. Connect your GitHub repository.
4. Select **Docker** as the Environment (Render auto-detects `render.yaml` and `Dockerfile`).
5. Choose the **Free** instance type.
6. Click **Create Web Service**.
7. Once deployed (typically 2–3 minutes), Render gives you a public URL (e.g. `https://royal-poker-arena.onrender.com`).
   - Open that URL on **any mobile phone or laptop browser worldwide**.
   - Tap **"📱 Multi-Mobile"** or share table invite links (`?room=ABC123`) to play in real-time with friends!

---

## Option 2: Deploy on Railway.app

[Railway](https://railway.app) automatically detects the included `railway.json` and `Dockerfile`.

### Steps:
1. Go to [railway.app](https://railway.app) and sign in with GitHub.
2. Click **"New Project" → "Deploy from GitHub repo"**.
3. Select your `royal-poker-arena` repository.
4. Railway builds the container and provisions a public domain under **Settings → Networking → Generate Domain**.
5. Your live poker arena is immediately accessible on `https://your-project.up.railway.app`!

---

## Option 3: Deploy on Fly.io

[Fly.io](https://fly.io) is optimized for latency-critical WebSocket applications.

### Steps:
1. Install Fly CLI:
   - **Windows (PowerShell):** `pwsh -Command "iwr https://fly.io/install.ps1 -useb | iex"`
   - **Mac/Linux:** `curl -L https://fly.io/install.sh | sh`
2. Sign in:
   ```bash
   fly auth login
   ```
3. Deploy directly using the included `fly.toml`:
   ```bash
   fly launch
   fly deploy
   ```
4. Run `fly open` to open your deployed game in the browser.

---

## Option 4: Instant Play on Local Wi-Fi (No Cloud Required)

If you and your friends or family are on the same local Wi-Fi, you can play right now without any cloud setup!

1. Start the server on your PC:
   ```bash
   python -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8008
   ```
2. The server detects your Wi-Fi LAN IP (e.g. `http://192.168.130.168:8008`).
3. On any mobile phone connected to the same Wi-Fi:
   - Open Safari or Chrome.
   - Go to `http://<YOUR_LAN_IP>:8008`.
   - Create an account or pick a guest avatar, create a table, and share the room code!

---

## 🔒 Production Environment Variables (Optional)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `8000` | Port listened by Uvicorn (Render & Railway inject this automatically). |
| `DATABASE_URL` | `sqlite:///./poker.db` | Connect a PostgreSQL instance for persistent multi-instance scaling. |
| `ENVIRONMENT` | `production` | Sets server runtime mode. |
| `FRONTEND_DIST` | `/app/frontend/dist` | Path to static frontend files served by FastAPI. |
